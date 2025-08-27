const express = require('express');
const Story = require('../models/Story');
const Chapter = require('../models/Chapter');
const Rating = require('../models/Rating');
const { auth, adminAuth } = require('../middleware/auth');

const router = express.Router();

// Lấy danh sách truyện với phân trang và filter
router.get('/', async (req, res) => {
  try {
    const {
      page = 1,
      limit = 20,
      genre,
      status,
      sort = 'newest',
      search,
      tag,
      author
    } = req.query;

    const query = {};
    
    // Filter theo thể loại
    if (genre) {
      query.genres = { $in: [genre] };
    }
    
    // Filter theo trạng thái
    if (status) {
      query.status = status;
    }
    
    // Filter theo tag
    if (tag) {
      query.tags = { $in: [tag] };
    }
    
    // Filter theo tác giả
    if (author) {
      query.author = { $regex: author, $options: 'i' };
    }
    
    // Tìm kiếm
    if (search) {
      query.$text = { $search: search };
    }

    // Sắp xếp
    let sortQuery = {};
    switch (sort) {
      case 'newest':
        sortQuery = { createdAt: -1 };
        break;
      case 'popular':
        sortQuery = { views: -1 };
        break;
      case 'rating':
        sortQuery = { 'rating.average': -1 };
        break;
      case 'updated':
        sortQuery = { lastUpdated: -1 };
        break;
      default:
        sortQuery = { createdAt: -1 };
    }

    const stories = await Story.find(query)
      .sort(sortQuery)
      .limit(limit * 1)
      .skip((page - 1) * limit)
      .populate('createdBy', 'username')
      .exec();

    const total = await Story.countDocuments(query);

    res.json({
      stories,
      currentPage: page,
      totalPages: Math.ceil(total / limit),
      totalStories: total
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Lỗi server' });
  }
});

// Lấy truyện hot/nổi bật
router.get('/featured', async (req, res) => {
  try {
    const popularStories = await Story.find()
      .sort({ views: -1 })
      .limit(10)
      .populate('createdBy', 'username');

    const topRatedStories = await Story.find()
      .sort({ 'rating.average': -1 })
      .limit(10)
      .populate('createdBy', 'username');

    const recentStories = await Story.find()
      .sort({ lastUpdated: -1 })
      .limit(10)
      .populate('createdBy', 'username');

    res.json({
      popular: popularStories,
      topRated: topRatedStories,
      recent: recentStories
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Lỗi server' });
  }
});

// Lấy chi tiết một truyện
router.get('/:id', async (req, res) => {
  try {
    const story = await Story.findById(req.params.id)
      .populate('createdBy', 'username avatar');

    if (!story) {
      return res.status(404).json({ message: 'Không tìm thấy truyện' });
    }

    // Tăng view count
    story.views += 1;
    await story.save();

    // Lấy danh sách chapters
    const chapters = await Chapter.find({ story: story._id })
      .sort({ chapterNumber: 1 })
      .select('title chapterNumber publishedAt views');

    // Lấy ratings
    const ratings = await Rating.find({ story: story._id })
      .populate('user', 'username avatar')
      .sort({ createdAt: -1 })
      .limit(10);

    res.json({
      story,
      chapters,
      ratings
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Lỗi server' });
  }
});

// Tạo truyện mới (Admin only)
router.post('/', adminAuth, async (req, res) => {
  try {
    const story = new Story({
      ...req.body,
      createdBy: req.user._id
    });

    await story.save();
    
    res.status(201).json(story);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Lỗi server' });
  }
});

// Cập nhật truyện (Admin only)
router.put('/:id', adminAuth, async (req, res) => {
  try {
    const story = await Story.findByIdAndUpdate(
      req.params.id,
      { ...req.body, lastUpdated: Date.now() },
      { new: true }
    );

    if (!story) {
      return res.status(404).json({ message: 'Không tìm thấy truyện' });
    }

    res.json(story);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Lỗi server' });
  }
});

// Xóa truyện (Admin only)
router.delete('/:id', adminAuth, async (req, res) => {
  try {
    const story = await Story.findByIdAndDelete(req.params.id);

    if (!story) {
      return res.status(404).json({ message: 'Không tìm thấy truyện' });
    }

    // Xóa tất cả chapters liên quan
    await Chapter.deleteMany({ story: req.params.id });

    res.json({ message: 'Đã xóa truyện thành công' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Lỗi server' });
  }
});

module.exports = router;

