const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const RecommendationService = require('../server/services/recommendationService');
const { UserInteraction, UserPreference, TrendingStory } = require('../server/models/Recommendation');

// Initialize recommendation service
const recommendationService = new RecommendationService();

// @route   GET /api/recommendations/for-user
// @desc    Get personalized recommendations for user
// @access  Private
router.get('/for-user', auth, async (req, res) => {
  try {
    const userId = req.user.id;
    const {
      limit = 10,
      algorithm = 'HYBRID',
      exclude = '',
      forceRefresh = false
    } = req.query;

    const excludeIds = exclude ? exclude.split(',') : [];
    
    const recommendations = await recommendationService.getRecommendations(userId, {
      limit: parseInt(limit),
      excludeIds,
      algorithm,
      forceRefresh: forceRefresh === 'true'
    });

    res.json({
      success: true,
      data: {
        recommendations,
        total: recommendations.length,
        algorithm,
        userId
      }
    });

  } catch (error) {
    console.error('[API] Error getting user recommendations:', error);
    res.status(500).json({
      success: false,
      message: 'Không thể lấy danh sách đề xuất',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// @route   GET /api/recommendations/trending
// @desc    Get trending stories
// @access  Public
router.get('/trending', async (req, res) => {
  try {
    const {
      timeframe = 'DAILY',
      limit = 10
    } = req.query;

    const trending = await recommendationService.trendingRecommendations(
      timeframe.toUpperCase(),
      parseInt(limit)
    );

    res.json({
      success: true,
      data: {
        trending,
        timeframe,
        total: trending.length
      }
    });

  } catch (error) {
    console.error('[API] Error getting trending stories:', error);
    res.status(500).json({
      success: false,
      message: 'Không thể lấy danh sách thịnh hành'
    });
  }
});

// @route   GET /api/recommendations/popular
// @desc    Get popular stories
// @access  Public
router.get('/popular', async (req, res) => {
  try {
    const { limit = 10 } = req.query;

    const popular = await recommendationService.popularityBasedRecommendations(
      parseInt(limit)
    );

    res.json({
      success: true,
      data: {
        stories: popular,
        total: popular.length
      }
    });

  } catch (error) {
    console.error('[API] Error getting popular stories:', error);
    res.status(500).json({
      success: false,
      message: 'Không thể lấy danh sách phổ biến'
    });
  }
});

// @route   POST /api/recommendations/track-interaction
// @desc    Track user interaction for recommendation learning
// @access  Private
router.post('/track-interaction', auth, async (req, res) => {
  try {
    const userId = req.user.id;
    const { storyId, interactionType, metadata = {} } = req.body;

    // Validate required fields
    if (!storyId || !interactionType) {
      return res.status(400).json({
        success: false,
        message: 'Thiếu thông tin storyId và interactionType'
      });
    }

    // Validate interaction type
    const validTypes = ['VIEW', 'BOOKMARK', 'READ', 'RATE', 'COMMENT', 'SHARE', 'LIKE'];
    if (!validTypes.includes(interactionType.toUpperCase())) {
      return res.status(400).json({
        success: false,
        message: 'Loại tương tác không hợp lệ'
      });
    }

    const interaction = await recommendationService.trackInteraction(
      userId,
      storyId,
      interactionType.toUpperCase(),
      metadata
    );

    res.json({
      success: true,
      data: {
        interaction: {
          id: interaction._id,
          interactionType,
          interactionValue: interaction.interactionValue,
          timestamp: interaction.timestamp
        }
      },
      message: 'Đã ghi nhận tương tác'
    });

  } catch (error) {
    console.error('[API] Error tracking interaction:', error);
    res.status(500).json({
      success: false,
      message: 'Không thể ghi nhận tương tác'
    });
  }
});

// @route   GET /api/recommendations/preferences
// @desc    Get user preferences
// @access  Private
router.get('/preferences', auth, async (req, res) => {
  try {
    const userId = req.user.id;
    
    const preferences = await UserPreference.findOne({ userId });
    
    if (!preferences) {
      // Return default preferences structure
      return res.json({
        success: true,
        data: {
          preferredGenres: [],
          preferredAuthors: [],
          preferredTags: [],
          readingSpeed: 50,
          preferredStoryLength: 'ANY',
          preferredStatus: 'ANY',
          avoidGenres: [],
          lastUpdated: null
        }
      });
    }

    res.json({
      success: true,
      data: preferences
    });

  } catch (error) {
    console.error('[API] Error getting user preferences:', error);
    res.status(500).json({
      success: false,
      message: 'Không thể lấy thông tin sở thích'
    });
  }
});

// @route   PUT /api/recommendations/preferences
// @desc    Update user preferences
// @access  Private
router.put('/preferences', auth, async (req, res) => {
  try {
    const userId = req.user.id;
    const updates = req.body;

    // Validate preferences data
    const allowedFields = [
      'preferredGenres', 'preferredAuthors', 'preferredTags',
      'readingSpeed', 'preferredStoryLength', 'preferredStatus', 'avoidGenres'
    ];

    const updateData = {};
    Object.keys(updates).forEach(key => {
      if (allowedFields.includes(key)) {
        updateData[key] = updates[key];
      }
    });

    updateData.lastUpdated = new Date();

    const preferences = await UserPreference.findOneAndUpdate(
      { userId },
      updateData,
      { new: true, upsert: true }
    );

    res.json({
      success: true,
      data: preferences,
      message: 'Đã cập nhật sở thích'
    });

  } catch (error) {
    console.error('[API] Error updating user preferences:', error);
    res.status(500).json({
      success: false,
      message: 'Không thể cập nhật sở thích'
    });
  }
});

// @route   GET /api/recommendations/interactions
// @desc    Get user interaction history
// @access  Private
router.get('/interactions', auth, async (req, res) => {
  try {
    const userId = req.user.id;
    const {
      limit = 50,
      types = '',
      page = 1
    } = req.query;

    const query = { userId };
    if (types) {
      query.interactionType = { $in: types.split(',').map(t => t.toUpperCase()) };
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const [interactions, total] = await Promise.all([
      UserInteraction.find(query)
        .populate('storyId', 'title author genres coverImage')
        .sort({ timestamp: -1 })
        .limit(parseInt(limit))
        .skip(skip)
        .lean(),
      UserInteraction.countDocuments(query)
    ]);

    res.json({
      success: true,
      data: {
        interactions,
        pagination: {
          current: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / parseInt(limit))
        }
      }
    });

  } catch (error) {
    console.error('[API] Error getting user interactions:', error);
    res.status(500).json({
      success: false,
      message: 'Không thể lấy lịch sử tương tác'
    });
  }
});

// @route   POST /api/recommendations/refresh
// @desc    Force refresh user recommendations
// @access  Private
router.post('/refresh', auth, async (req, res) => {
  try {
    const userId = req.user.id;
    const { algorithm = 'HYBRID' } = req.body;

    // Update user preferences from recent interactions
    await recommendationService.updateUserPreferences(userId);

    // Generate fresh recommendations
    const recommendations = await recommendationService.getRecommendations(userId, {
      limit: 20,
      algorithm,
      forceRefresh: true
    });

    res.json({
      success: true,
      data: {
        recommendations,
        total: recommendations.length,
        algorithm,
        refreshedAt: new Date()
      },
      message: 'Đã làm mới danh sách đề xuất'
    });

  } catch (error) {
    console.error('[API] Error refreshing recommendations:', error);
    res.status(500).json({
      success: false,
      message: 'Không thể làm mới đề xuất'
    });
  }
});

// @route   GET /api/recommendations/similar/:storyId
// @desc    Get stories similar to a specific story
// @access  Public
router.get('/similar/:storyId', async (req, res) => {
  try {
    const { storyId } = req.params;
    const { limit = 10 } = req.query;

    // For now, use content-based similarity
    // This could be enhanced with the StorySimilarity model in the future
    const Story = require('../models/Story');
    
    const targetStory = await Story.findById(storyId);
    if (!targetStory) {
      return res.status(404).json({
        success: false,
        message: 'Không tìm thấy truyện'
      });
    }

    // Find similar stories based on genres and tags
    const similarStories = await Story.find({
      _id: { $ne: storyId },
      $or: [
        { genres: { $in: targetStory.genres } },
        { tags: { $in: targetStory.tags } },
        { author: targetStory.author }
      ]
    })
    .limit(parseInt(limit))
    .populate('author', 'name')
    .lean();

    const recommendations = similarStories.map((story, index) => ({
      storyId: story._id,
      score: Math.max(0.8 - (index * 0.05), 0.3),
      reasoning: [{
        factor: 'GENRE_MATCH',
        weight: 1,
        description: 'Cùng thể loại và tác giả'
      }],
      algorithmUsed: 'CONTENT_BASED',
      story
    }));

    res.json({
      success: true,
      data: {
        targetStory: {
          id: targetStory._id,
          title: targetStory.title,
          author: targetStory.author
        },
        recommendations,
        total: recommendations.length
      }
    });

  } catch (error) {
    console.error('[API] Error getting similar stories:', error);
    res.status(500).json({
      success: false,
      message: 'Không thể lấy truyện tương tự'
    });
  }
});

// @route   GET /api/recommendations/stats
// @desc    Get recommendation system statistics
// @access  Private (Admin)
router.get('/stats', auth, async (req, res) => {
  try {
    // Basic stats for now - could be enhanced
    const [
      totalInteractions,
      totalUsers,
      totalPreferences,
      recentInteractions
    ] = await Promise.all([
      UserInteraction.countDocuments(),
      UserInteraction.distinct('userId').then(users => users.length),
      UserPreference.countDocuments(),
      UserInteraction.countDocuments({
        timestamp: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) }
      })
    ]);

    // Interaction type distribution
    const interactionDistribution = await UserInteraction.aggregate([
      {
        $group: {
          _id: '$interactionType',
          count: { $sum: 1 }
        }
      },
      { $sort: { count: -1 } }
    ]);

    res.json({
      success: true,
      data: {
        overview: {
          totalInteractions,
          totalUsers,
          totalPreferences,
          recentInteractions
        },
        interactionDistribution,
        generatedAt: new Date()
      }
    });

  } catch (error) {
    console.error('[API] Error getting recommendation stats:', error);
    res.status(500).json({
      success: false,
      message: 'Không thể lấy thống kê'
    });
  }
});

module.exports = router;



