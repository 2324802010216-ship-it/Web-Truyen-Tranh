const express = require('express');
const Report = require('../models/Report');
const { auth, adminAuth } = require('../middleware/auth');

const router = express.Router();

// Tạo báo lỗi
router.post('/', auth, async (req, res) => {
  try {
    const { storyId, chapterId, type, message } = req.body;
    const report = await Report.create({
      story: storyId,
      chapter: chapterId,
      user: req.user._id,
      type,
      message
    });
    res.status(201).json(report);
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Lỗi server' });
  }
});

// Danh sách báo lỗi (Admin)
router.get('/', adminAuth, async (req, res) => {
  try {
    const { page = 1, limit = 20, status } = req.query;
    const q = {};
    if (status) q.status = status;
    const reports = await Report.find(q)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit * 1)
      .populate('user', 'username')
      .populate('story', 'title')
      .populate('chapter', 'title chapterNumber');
    const total = await Report.countDocuments(q);
    res.json({ reports, currentPage: Number(page), totalPages: Math.ceil(total / limit), total });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Lỗi server' });
  }
});

// Cập nhật trạng thái (Admin)
router.put('/:id', adminAuth, async (req, res) => {
  try {
    const { status } = req.body;
    const report = await Report.findByIdAndUpdate(req.params.id, { status }, { new: true });
    if (!report) return res.status(404).json({ message: 'Không tìm thấy báo cáo' });
    res.json(report);
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Lỗi server' });
  }
});

module.exports = router;










