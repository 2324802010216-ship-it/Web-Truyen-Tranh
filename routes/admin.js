const express = require('express');
const { adminAuth } = require('../middleware/auth');
const User = require('../models/User');
const Story = require('../models/Story');
const Chapter = require('../models/Chapter');
const Comment = require('../models/Comment');
const Report = require('../models/Report');

const router = express.Router();

// @desc    Get dashboard stats
// @route   GET /api/admin/dashboard
// @access  Private (Admin)
router.get('/dashboard', adminAuth, async (req, res) => {
  try {
    const { range = '7d' } = req.query;
    
    // Calculate date range
    const now = new Date();
    let startDate;
    
    switch (range) {
      case '7d':
        startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        break;
      case '30d':
        startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        break;
      case '90d':
        startDate = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
        break;
      default:
        startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    }

    // Get basic counts
    const [totalUsers, totalStories, totalChapters, totalComments, totalViews] = await Promise.all([
      User.countDocuments(),
      Story.countDocuments(),
      Chapter.countDocuments(),
      Comment.countDocuments(),
      Story.aggregate([
        { $group: { _id: null, totalViews: { $sum: '$views' } } }
      ]).then(result => result[0]?.totalViews || 0)
    ]);

    // Get moderation counts
    const [pendingModeration, reportedContent] = await Promise.all([
      Comment.countDocuments({ isModerated: false }),
      Report.countDocuments({ status: 'pending' })
    ]);

    // Get recent activity
    const recentActivity = await Promise.all([
      // Recent users
      User.find({ createdAt: { $gte: startDate } })
        .sort({ createdAt: -1 })
        .limit(5)
        .then(users => users.map(user => ({
          type: 'user',
          action: 'Đăng ký mới',
          user: user.username,
          time: formatTimeAgo(user.createdAt)
        }))),
      
      // Recent stories
      Story.find({ createdAt: { $gte: startDate } })
        .sort({ createdAt: -1 })
        .limit(5)
        .then(stories => stories.map(story => ({
          type: 'story',
          action: 'Truyện mới',
          title: story.title,
          time: formatTimeAgo(story.createdAt)
        }))),
      
      // Recent comments
      Comment.find({ createdAt: { $gte: startDate } })
        .populate('user', 'username')
        .sort({ createdAt: -1 })
        .limit(5)
        .then(comments => comments.map(comment => ({
          type: 'comment',
          action: 'Bình luận mới',
          user: comment.user.username,
          time: formatTimeAgo(comment.createdAt)
        }))),
      
      // Recent reports
      Report.find({ createdAt: { $gte: startDate } })
        .populate('user', 'username')
        .sort({ createdAt: -1 })
        .limit(5)
        .then(reports => reports.map(report => ({
          type: 'report',
          action: 'Báo cáo mới',
          user: report.user.username,
          time: formatTimeAgo(report.createdAt)
        })))
    ]);

    // Get top stories
    const topStories = await Story.find()
      .sort({ views: -1 })
      .limit(5)
      .select('title views rating');

    // Get user growth data
    const userGrowth = await User.aggregate([
      { $match: { createdAt: { $gte: startDate } } },
      {
        $group: {
          _id: {
            $dateToString: { format: '%Y-%m-%d', date: '$createdAt' }
          },
          count: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    // Format user growth data
    const userGrowthFormatted = userGrowth.map(item => ({
      date: item._id,
      users: item.count
    }));

    // Combine all recent activities and sort by time
    const allActivities = [...recentActivity.flat()]
      .sort((a, b) => new Date(b.time) - new Date(a.time))
      .slice(0, 10);

    res.json({
      totalUsers,
      totalStories,
      totalChapters,
      totalComments,
      totalViews,
      pendingModeration,
      reportedContent,
      recentActivity: allActivities,
      topStories,
      userGrowth: userGrowthFormatted
    });

  } catch (error) {
    console.error('Error fetching dashboard stats:', error);
    res.status(500).json({ message: 'Lỗi server khi tải thống kê dashboard' });
  }
});

// Helper function to format time ago
function formatTimeAgo(date) {
  const now = new Date();
  const diffInSeconds = Math.floor((now - date) / 1000);
  
  if (diffInSeconds < 60) {
    return `${diffInSeconds} giây trước`;
  } else if (diffInSeconds < 3600) {
    const minutes = Math.floor(diffInSeconds / 60);
    return `${minutes} phút trước`;
  } else if (diffInSeconds < 86400) {
    const hours = Math.floor(diffInSeconds / 3600);
    return `${hours} giờ trước`;
  } else {
    const days = Math.floor(diffInSeconds / 86400);
    return `${days} ngày trước`;
  }
}

module.exports = router;








