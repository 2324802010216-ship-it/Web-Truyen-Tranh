const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const SocialService = require('../server/services/socialService');

// Initialize social service
const socialService = new SocialService();

// ===== USER FOLLOWING ROUTES =====

// @route   POST /api/social/follow/:userId
// @desc    Follow a user
// @access  Private
router.post('/follow/:userId', auth, async (req, res) => {
  try {
    const followerId = req.user.id;
    const followingId = req.params.userId;

    const result = await socialService.followUser(followerId, followingId);

    res.json({
      success: true,
      message: result.message
    });

  } catch (error) {
    console.error('[Social] Error following user:', error);
    res.status(400).json({
      success: false,
      message: error.message || 'Không thể follow người dùng'
    });
  }
});

// @route   DELETE /api/social/follow/:userId
// @desc    Unfollow a user
// @access  Private
router.delete('/follow/:userId', auth, async (req, res) => {
  try {
    const followerId = req.user.id;
    const followingId = req.params.userId;

    const result = await socialService.unfollowUser(followerId, followingId);

    res.json({
      success: true,
      message: result.message
    });

  } catch (error) {
    console.error('[Social] Error unfollowing user:', error);
    res.status(400).json({
      success: false,
      message: error.message || 'Không thể unfollow người dùng'
    });
  }
});

// @route   GET /api/social/followers/:userId
// @desc    Get user's followers
// @access  Public
router.get('/followers/:userId', async (req, res) => {
  try {
    const userId = req.params.userId;
    const { limit = 20, skip = 0, search = '' } = req.query;

    const result = await socialService.getFollowers(userId, {
      limit: parseInt(limit),
      skip: parseInt(skip),
      search
    });

    res.json({
      success: true,
      data: result
    });

  } catch (error) {
    console.error('[Social] Error getting followers:', error);
    res.status(500).json({
      success: false,
      message: 'Không thể lấy danh sách followers'
    });
  }
});

// @route   GET /api/social/following/:userId
// @desc    Get user's following list
// @access  Public
router.get('/following/:userId', async (req, res) => {
  try {
    const userId = req.params.userId;
    const { limit = 20, skip = 0, search = '' } = req.query;

    const result = await socialService.getFollowing(userId, {
      limit: parseInt(limit),
      skip: parseInt(skip),
      search
    });

    res.json({
      success: true,
      data: result
    });

  } catch (error) {
    console.error('[Social] Error getting following:', error);
    res.status(500).json({
      success: false,
      message: 'Không thể lấy danh sách following'
    });
  }
});

// @route   GET /api/social/is-following/:userId
// @desc    Check if current user is following another user
// @access  Private
router.get('/is-following/:userId', auth, async (req, res) => {
  try {
    const followerId = req.user.id;
    const followingId = req.params.userId;

    const isFollowing = await socialService.isFollowing(followerId, followingId);

    res.json({
      success: true,
      data: { isFollowing }
    });

  } catch (error) {
    console.error('[Social] Error checking follow status:', error);
    res.status(500).json({
      success: false,
      message: 'Không thể kiểm tra trạng thái follow'
    });
  }
});

// ===== ACTIVITY FEED ROUTES =====

// @route   POST /api/social/activity
// @desc    Create user activity
// @access  Private
router.post('/activity', auth, async (req, res) => {
  try {
    const userId = req.user.id;
    const { activityType, targetId, targetType, metadata } = req.body;

    // Validate required fields
    if (!activityType || !targetId || !targetType) {
      return res.status(400).json({
        success: false,
        message: 'Thiếu thông tin bắt buộc'
      });
    }

    const activity = await socialService.createActivity(
      userId,
      activityType,
      targetId,
      targetType,
      metadata
    );

    res.json({
      success: true,
      data: activity,
      message: 'Đã ghi nhận hoạt động'
    });

  } catch (error) {
    console.error('[Social] Error creating activity:', error);
    res.status(500).json({
      success: false,
      message: 'Không thể tạo hoạt động'
    });
  }
});

// @route   GET /api/social/feed
// @desc    Get activity feed for current user
// @access  Private
router.get('/feed', auth, async (req, res) => {
  try {
    const userId = req.user.id;
    const { limit = 20, skip = 0 } = req.query;

    const activities = await socialService.getActivityFeed(userId, {
      limit: parseInt(limit),
      skip: parseInt(skip)
    });

    res.json({
      success: true,
      data: activities
    });

  } catch (error) {
    console.error('[Social] Error getting activity feed:', error);
    res.status(500).json({
      success: false,
      message: 'Không thể lấy activity feed'
    });
  }
});

// @route   GET /api/social/activities/:userId
// @desc    Get user's activities
// @access  Public
router.get('/activities/:userId', async (req, res) => {
  try {
    const userId = req.params.userId;
    const { limit = 20, skip = 0, types = '' } = req.query;

    const typeArray = types ? types.split(',') : [];

    const result = await socialService.getUserActivities(userId, {
      limit: parseInt(limit),
      skip: parseInt(skip),
      types: typeArray
    });

    res.json({
      success: true,
      data: result
    });

  } catch (error) {
    console.error('[Social] Error getting user activities:', error);
    res.status(500).json({
      success: false,
      message: 'Không thể lấy hoạt động của người dùng'
    });
  }
});

// ===== READING CLUBS ROUTES =====

// @route   POST /api/social/clubs
// @desc    Create a reading club
// @access  Private
router.post('/clubs', auth, async (req, res) => {
  try {
    const creatorId = req.user.id;
    const clubData = req.body;

    // Basic validation
    if (!clubData.name || !clubData.description) {
      return res.status(400).json({
        success: false,
        message: 'Tên và mô tả club là bắt buộc'
      });
    }

    const club = await socialService.createClub(creatorId, clubData);

    res.status(201).json({
      success: true,
      data: club,
      message: 'Đã tạo club thành công'
    });

  } catch (error) {
    console.error('[Social] Error creating club:', error);
    res.status(500).json({
      success: false,
      message: 'Không thể tạo club'
    });
  }
});

// @route   GET /api/social/clubs
// @desc    Get reading clubs
// @access  Public
router.get('/clubs', async (req, res) => {
  try {
    const {
      limit = 20,
      skip = 0,
      search = '',
      tags = '',
      sortBy = 'members'
    } = req.query;

    const tagArray = tags ? tags.split(',') : [];

    const result = await socialService.getClubs({
      limit: parseInt(limit),
      skip: parseInt(skip),
      search,
      tags: tagArray,
      sortBy
    });

    res.json({
      success: true,
      data: result
    });

  } catch (error) {
    console.error('[Social] Error getting clubs:', error);
    res.status(500).json({
      success: false,
      message: 'Không thể lấy danh sách clubs'
    });
  }
});

// @route   POST /api/social/clubs/:clubId/join
// @desc    Join a reading club
// @access  Private
router.post('/clubs/:clubId/join', auth, async (req, res) => {
  try {
    const clubId = req.params.clubId;
    const userId = req.user.id;

    const club = await socialService.joinClub(clubId, userId);

    res.json({
      success: true,
      data: club,
      message: 'Đã tham gia club thành công'
    });

  } catch (error) {
    console.error('[Social] Error joining club:', error);
    res.status(400).json({
      success: false,
      message: error.message || 'Không thể tham gia club'
    });
  }
});

// @route   POST /api/social/clubs/:clubId/leave
// @desc    Leave a reading club
// @access  Private
router.post('/clubs/:clubId/leave', auth, async (req, res) => {
  try {
    const clubId = req.params.clubId;
    const userId = req.user.id;

    const club = await socialService.leaveClub(clubId, userId);

    res.json({
      success: true,
      data: club,
      message: 'Đã rời khỏi club'
    });

  } catch (error) {
    console.error('[Social] Error leaving club:', error);
    res.status(400).json({
      success: false,
      message: error.message || 'Không thể rời club'
    });
  }
});

// @route   GET /api/social/clubs/my
// @desc    Get user's clubs
// @access  Private
router.get('/clubs/my', auth, async (req, res) => {
  try {
    const userId = req.user.id;

    const clubs = await socialService.getUserClubs(userId);

    res.json({
      success: true,
      data: clubs
    });

  } catch (error) {
    console.error('[Social] Error getting user clubs:', error);
    res.status(500).json({
      success: false,
      message: 'Không thể lấy danh sách clubs của bạn'
    });
  }
});

// ===== CLUB DISCUSSIONS ROUTES =====

// @route   POST /api/social/clubs/:clubId/discussions
// @desc    Create a discussion in club
// @access  Private
router.post('/clubs/:clubId/discussions', auth, async (req, res) => {
  try {
    const clubId = req.params.clubId;
    const userId = req.user.id;
    const discussionData = req.body;

    // Basic validation
    if (!discussionData.title || !discussionData.content) {
      return res.status(400).json({
        success: false,
        message: 'Tiêu đề và nội dung là bắt buộc'
      });
    }

    const discussion = await socialService.createDiscussion(clubId, userId, discussionData);

    res.status(201).json({
      success: true,
      data: discussion,
      message: 'Đã tạo thảo luận thành công'
    });

  } catch (error) {
    console.error('[Social] Error creating discussion:', error);
    res.status(400).json({
      success: false,
      message: error.message || 'Không thể tạo thảo luận'
    });
  }
});

// @route   GET /api/social/clubs/:clubId/discussions
// @desc    Get club discussions
// @access  Public
router.get('/clubs/:clubId/discussions', async (req, res) => {
  try {
    const clubId = req.params.clubId;
    const { limit = 20, skip = 0, type = '', pinned = false } = req.query;

    const result = await socialService.getClubDiscussions(clubId, {
      limit: parseInt(limit),
      skip: parseInt(skip),
      type,
      pinned: pinned === 'true'
    });

    res.json({
      success: true,
      data: result
    });

  } catch (error) {
    console.error('[Social] Error getting club discussions:', error);
    res.status(500).json({
      success: false,
      message: 'Không thể lấy thảo luận của club'
    });
  }
});

// ===== USER SOCIAL STATS ROUTES =====

// @route   GET /api/social/stats/:userId
// @desc    Get user's social stats
// @access  Public
router.get('/stats/:userId', async (req, res) => {
  try {
    const userId = req.params.userId;

    const stats = await socialService.getUserSocialStats(userId);

    res.json({
      success: true,
      data: stats
    });

  } catch (error) {
    console.error('[Social] Error getting user social stats:', error);
    res.status(500).json({
      success: false,
      message: 'Không thể lấy thống kê xã hội'
    });
  }
});

// ===== SUGGESTIONS ROUTES =====

// @route   GET /api/social/suggestions/users
// @desc    Get suggested users to follow
// @access  Private
router.get('/suggestions/users', auth, async (req, res) => {
  try {
    const userId = req.user.id;
    const { limit = 10 } = req.query;

    const suggestions = await socialService.getSuggestedUsers(userId, parseInt(limit));

    res.json({
      success: true,
      data: suggestions
    });

  } catch (error) {
    console.error('[Social] Error getting user suggestions:', error);
    res.status(500).json({
      success: false,
      message: 'Không thể lấy gợi ý người dùng'
    });
  }
});

// @route   GET /api/social/suggestions/clubs
// @desc    Get popular clubs
// @access  Public
router.get('/suggestions/clubs', async (req, res) => {
  try {
    const { limit = 10 } = req.query;

    const clubs = await socialService.getPopularClubs(parseInt(limit));

    res.json({
      success: true,
      data: clubs
    });

  } catch (error) {
    console.error('[Social] Error getting popular clubs:', error);
    res.status(500).json({
      success: false,
      message: 'Không thể lấy danh sách clubs phổ biến'
    });
  }
});

module.exports = router;



