const express = require('express');
const Chapter = require('../models/Chapter');
const Story = require('../models/Story');
const { auth, adminAuth } = require('../middleware/auth');

const router = express.Router();
const multer = require('multer');
const fs = require('fs');
const path = require('path');

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    const uploadDir = path.join(__dirname, '..', 'uploads', 'chapters');
    fs.mkdirSync(uploadDir, { recursive: true });
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    const unique = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, unique + '-' + file.originalname);
  }
});
const upload = multer({ storage });

// Lấy chi tiết một chapter
router.get('/:id', async (req, res) => {
  try {
    const chapter = await Chapter.findById(req.params.id)
      .populate('story', 'title author')
      .populate('createdBy', 'username');

    if (!chapter) {
      return res.status(404).json({ message: 'Không tìm thấy chương' });
    }

    // Tăng view count
    chapter.views += 1;
    await chapter.save();

    // Lưu lịch sử đọc nếu user đã đăng nhập
    if (req.headers.authorization) {
      try {
        const User = require('../models/User');
        const jwt = require('jsonwebtoken');
        const config = require('../config');
        
        const token = req.headers.authorization.replace('Bearer ', '');
        const decoded = jwt.verify(token, config.JWT_SECRET);
        
        const user = await User.findById(decoded.id);
        if (user) {
          // Xóa lịch sử cũ của truyện này
          user.readingHistory = user.readingHistory.filter(
            h => h.story.toString() !== chapter.story._id.toString()
          );
          
          // Thêm lịch sử mới
          user.readingHistory.unshift({
            story: chapter.story._id,
            chapter: chapter._id,
            readAt: new Date()
          });
          
          // Giữ tối đa 50 lịch sử
          if (user.readingHistory.length > 50) {
            user.readingHistory = user.readingHistory.slice(0, 50);
          }
          
          await user.save();
        }
      } catch (err) {
        // Không làm gì nếu lỗi auth
      }
    }

    // Lấy chapter trước và sau
    const prevChapter = await Chapter.findOne({
      story: chapter.story._id,
      chapterNumber: { $lt: chapter.chapterNumber }
    }).sort({ chapterNumber: -1 }).select('_id title chapterNumber');

    const nextChapter = await Chapter.findOne({
      story: chapter.story._id,
      chapterNumber: { $gt: chapter.chapterNumber }
    }).sort({ chapterNumber: 1 }).select('_id title chapterNumber');

    res.json({
      chapter,
      prevChapter,
      nextChapter
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Lỗi server' });
  }
});

// Tạo chapter mới (Admin only)
router.post('/', adminAuth, async (req, res) => {
  try {
    const { storyId, title, content, chapterNumber } = req.body;

    // Kiểm tra story tồn tại
    const story = await Story.findById(storyId);
    if (!story) {
      return res.status(404).json({ message: 'Không tìm thấy truyện' });
    }

    // Kiểm tra chapter number đã tồn tại
    const existingChapter = await Chapter.findOne({
      story: storyId,
      chapterNumber
    });

    if (existingChapter) {
      return res.status(400).json({
        message: 'Số chương đã tồn tại'
      });
    }

    const chapter = new Chapter({
      title,
      content,
      chapterNumber,
      story: storyId,
      createdBy: req.user._id
    });

    await chapter.save();

    // Cập nhật lastUpdated của story
    story.lastUpdated = Date.now();
    await story.save();

    // Gửi notification cho người đọc
    try {
      const notificationService = require('../server/services/notificationService');
      await notificationService.sendNewChapterNotification(storyId, chapterNumber);
    } catch (notifError) {
      console.error('Error sending notification:', notifError);
      // Don't fail the request if notification fails
    }

    res.status(201).json(chapter);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Lỗi server' });
  }
});

// Cập nhật chapter (Admin only)
router.put('/:id', adminAuth, async (req, res) => {
  try {
    const chapter = await Chapter.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true }
    );

    if (!chapter) {
      return res.status(404).json({ message: 'Không tìm thấy chương' });
    }

    res.json(chapter);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Lỗi server' });
  }
});

// Xóa chapter (Admin only)
router.delete('/:id', adminAuth, async (req, res) => {
  try {
    const chapter = await Chapter.findByIdAndDelete(req.params.id);

    if (!chapter) {
      return res.status(404).json({ message: 'Không tìm thấy chương' });
    }

    res.json({ message: 'Đã xóa chương thành công' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Lỗi server' });
  }
});

// Upload ảnh chapter (Admin only)
router.post('/upload-images', adminAuth, upload.array('images', 200), async (req, res) => {
  try {
    const { storyId, title, chapterNumber } = req.body;
    const story = await Story.findById(storyId);
    if (!story) return res.status(404).json({ message: 'Không tìm thấy truyện' });
    const files = req.files || [];
    if (files.length === 0) return res.status(400).json({ message: 'Không có ảnh nào' });

    // Tạo chapter mới
    const chapter = new Chapter({
      title,
      content: '',
      chapterNumber: Number(chapterNumber),
      story: storyId,
      createdBy: req.user._id,
      images: files.map((f, idx) => ({ url: `/uploads/chapters/${f.filename}`, order: idx }))
    });
    await chapter.save();

    story.lastUpdated = Date.now();
    await story.save();

    // Gửi notification cho người đọc
    try {
      const notificationService = require('../server/services/notificationService');
      await notificationService.sendNewChapterNotification(storyId, chapterNumber);
    } catch (notifError) {
      console.error('Error sending notification:', notifError);
      // Don't fail the request if notification fails
    }

    res.status(201).json({ chapter });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Lỗi server' });
  }
});

module.exports = router;

