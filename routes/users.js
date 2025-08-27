const express = require('express');
const User = require('../models/User');
const Story = require('../models/Story');
const Rating = require('../models/Rating');
const { auth, adminAuth } = require('../middleware/auth');
const Comment = require('../models/Comment');

const router = express.Router();

// Danh sách người dùng (Admin)
router.get('/', adminAuth, async (req, res) => {
  try {
    const { page = 1, limit = 50, search } = req.query;
    const q = {};
    if (search) {
      q.$or = [
        { username: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } }
      ];
    }

    const users = await User.find(q)
      .select('-password')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit * 1);
    const total = await User.countDocuments(q);

    res.json({ users, currentPage: Number(page), totalPages: Math.ceil(total / limit), totalUsers: total });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Lỗi server' });
  }
});

// Thống kê người dùng và bình luận (Admin)
router.get('/stats', adminAuth, async (req, res) => {
  try {
    const [totalUsers, totalComments] = await Promise.all([
      User.countDocuments({}),
      Comment.countDocuments({})
    ]);
    res.json({ totalUsers, totalComments });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Lỗi server' });
  }
});

// Cập nhật thông tin cá nhân
router.put('/profile', auth, async (req, res) => {
  try {
    const { username, email, avatar } = req.body;
    
    // Kiểm tra username và email không trùng với user khác
    const existingUser = await User.findOne({
      $and: [
        { _id: { $ne: req.user._id } },
        { $or: [{ username }, { email }] }
      ]
    });

    if (existingUser) {
      return res.status(400).json({
        message: 'Username hoặc email đã được sử dụng'
      });
    }

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { username, email, avatar },
      { new: true }
    ).select('-password');

    res.json(user);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Lỗi server' });
  }
});

// Cập nhật preferences đọc truyện
router.put('/preferences', auth, async (req, res) => {
  try {
    const { fontSize, fontFamily, theme } = req.body;
    
    const user = await User.findByIdAndUpdate(
      req.user._id,
      {
        'preferences.fontSize': fontSize,
        'preferences.fontFamily': fontFamily,
        'preferences.theme': theme
      },
      { new: true }
    ).select('-password');

    res.json(user.preferences);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Lỗi server' });
  }
});

// Thêm/Xóa bookmark
router.post('/bookmark/:storyId', auth, async (req, res) => {
  try {
    const { storyId } = req.params;
    
    // Kiểm tra story tồn tại
    const story = await Story.findById(storyId);
    if (!story) {
      return res.status(404).json({ message: 'Không tìm thấy truyện' });
    }

    const user = await User.findById(req.user._id);
    const isBookmarked = user.bookmarks.some(
      bookmark => bookmark.story.toString() === storyId
    );

    if (isBookmarked) {
      // Xóa bookmark
      user.bookmarks = user.bookmarks.filter(
        bookmark => bookmark.story.toString() !== storyId
      );
    } else {
      // Thêm bookmark
      user.bookmarks.unshift({
        story: storyId,
        addedAt: new Date()
      });
    }

    await user.save();

    res.json({
      isBookmarked: !isBookmarked,
      message: isBookmarked ? 'Đã xóa khỏi danh sách yêu thích' : 'Đã thêm vào danh sách yêu thích'
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Lỗi server' });
  }
});

// Lấy danh sách bookmark
router.get('/bookmarks', auth, async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    
    const user = await User.findById(req.user._id)
      .populate({
        path: 'bookmarks.story',
        select: 'title author cover genres status views rating',
        options: {
          skip: (page - 1) * limit,
          limit: limit * 1
        }
      });

    const bookmarks = user.bookmarks
      .filter(bookmark => bookmark.story) // Lọc bỏ story đã bị xóa
      .slice((page - 1) * limit, page * limit);

    res.json({
      bookmarks,
      currentPage: page,
      totalPages: Math.ceil(user.bookmarks.length / limit),
      totalBookmarks: user.bookmarks.length
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Lỗi server' });
  }
});

// Lấy lịch sử đọc
router.get('/history', auth, async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    
    const user = await User.findById(req.user._id)
      .populate({
        path: 'readingHistory.story',
        select: 'title author cover'
      })
      .populate({
        path: 'readingHistory.chapter',
        select: 'title chapterNumber'
      });

    const history = user.readingHistory
      .filter(item => item.story && item.chapter) // Lọc bỏ dữ liệu đã bị xóa
      .slice((page - 1) * limit, page * limit);

    res.json({
      history,
      currentPage: page,
      totalPages: Math.ceil(user.readingHistory.length / limit),
      totalHistory: user.readingHistory.length
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Lỗi server' });
  }
});

// Đánh giá truyện
router.post('/rate/:storyId', auth, async (req, res) => {
  try {
    const { storyId } = req.params;
    const { rating, review } = req.body;

    // Kiểm tra story tồn tại
    const story = await Story.findById(storyId);
    if (!story) {
      return res.status(404).json({ message: 'Không tìm thấy truyện' });
    }

    // Kiểm tra user đã rate chưa
    let existingRating = await Rating.findOne({
      user: req.user._id,
      story: storyId
    });

    if (existingRating) {
      // Cập nhật rating cũ
      existingRating.rating = rating;
      existingRating.review = review;
      await existingRating.save();
    } else {
      // Tạo rating mới
      existingRating = new Rating({
        user: req.user._id,
        story: storyId,
        rating,
        review
      });
      await existingRating.save();
    }

    // Cập nhật rating trung bình cho story
    const allRatings = await Rating.find({ story: storyId });
    const avgRating = allRatings.reduce((sum, r) => sum + r.rating, 0) / allRatings.length;
    
    story.rating.average = Math.round(avgRating * 10) / 10;
    story.rating.count = allRatings.length;
    await story.save();

    res.json({
      rating: existingRating,
      storyRating: {
        average: story.rating.average,
        count: story.rating.count
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Lỗi server' });
  }
});

// Lấy rating của user cho một truyện
router.get('/rating/:storyId', auth, async (req, res) => {
  try {
    const rating = await Rating.findOne({
      user: req.user._id,
      story: req.params.storyId
    });

    res.json({ rating });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Lỗi server' });
  }
});

module.exports = router;

