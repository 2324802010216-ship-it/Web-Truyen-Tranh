const express = require('express');
const router = express.Router();
const auth = require('../../middleware/auth');
const notificationService = require('../services/notificationService');
const { body, validationResult } = require('express-validator');

// @route   POST /api/notifications/subscribe
// @desc    Subscribe to push notifications
// @access  Private
router.post('/subscribe', [
  auth,
  body('endpoint').notEmpty().withMessage('Endpoint is required'),
  body('keys.p256dh').notEmpty().withMessage('P256DH key is required'),
  body('keys.auth').notEmpty().withMessage('Auth key is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        success: false, 
        message: 'Validation failed',
        errors: errors.array() 
      });
    }

    const { endpoint, keys } = req.body;
    const userId = req.user.id;
    const userAgent = req.get('User-Agent');

    const subscription = await notificationService.saveSubscription(
      userId,
      { endpoint, keys },
      userAgent
    );

    res.json({
      success: true,
      message: 'Subscription saved successfully',
      subscriptionId: subscription._id
    });
  } catch (error) {
    console.error('Subscribe error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error while saving subscription' 
    });
  }
});

// @route   POST /api/notifications/unsubscribe
// @desc    Unsubscribe from push notifications
// @access  Private
router.post('/unsubscribe', auth, async (req, res) => {
  try {
    const userId = req.user.id;
    const { endpoint } = req.body;

    await notificationService.removeSubscription(userId, endpoint);

    res.json({
      success: true,
      message: 'Unsubscribed successfully'
    });
  } catch (error) {
    console.error('Unsubscribe error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error while removing subscription' 
    });
  }
});

// @route   POST /api/notifications/test
// @desc    Send test notification
// @access  Private
router.post('/test', auth, async (req, res) => {
  try {
    const userId = req.user.id;

    const result = await notificationService.sendTestNotification(userId);

    if (result.success) {
      res.json({
        success: true,
        message: 'Test notification sent successfully',
        result
      });
    } else {
      res.status(400).json({
        success: false,
        message: 'Failed to send test notification',
        reason: result.reason || 'Unknown error'
      });
    }
  } catch (error) {
    console.error('Test notification error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error while sending test notification' 
    });
  }
});

// @route   GET /api/notifications/history
// @desc    Get notification history for user
// @access  Private
router.get('/history', auth, async (req, res) => {
  try {
    const userId = req.user.id;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;

    const history = await notificationService.getNotificationHistory(userId, page, limit);

    res.json({
      success: true,
      data: history
    });
  } catch (error) {
    console.error('Notification history error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error while fetching notification history' 
    });
  }
});

// @route   GET /api/notifications/stats
// @desc    Get notification statistics
// @access  Private
router.get('/stats', auth, async (req, res) => {
  try {
    const userId = req.user.id;
    const stats = await notificationService.getNotificationStats(userId);

    res.json({
      success: true,
      data: stats
    });
  } catch (error) {
    console.error('Notification stats error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error while fetching notification stats' 
    });
  }
});

// @route   POST /api/notifications/send
// @desc    Send notification to specific users (Admin only)
// @access  Private (Admin)
router.post('/send', [
  auth,
  body('title').notEmpty().withMessage('Title is required'),
  body('body').notEmpty().withMessage('Body is required'),
  body('userIds').isArray().withMessage('User IDs must be an array')
], async (req, res) => {
  try {
    // Check if user is admin
    if (req.user.role !== 'admin') {
      return res.status(403).json({ 
        success: false, 
        message: 'Access denied. Admin privileges required.' 
      });
    }

    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        success: false, 
        message: 'Validation failed',
        errors: errors.array() 
      });
    }

    const { title, body, userIds, data = {}, actions = [] } = req.body;

    const notificationData = {
      title,
      body,
      icon: '/logo192.png',
      tag: `admin-${Date.now()}`,
      data: { type: 'system', ...data },
      actions,
      requireInteraction: true
    };

    const results = [];
    for (const userId of userIds) {
      try {
        const result = await notificationService.sendToUser(userId, notificationData);
        results.push({ userId, ...result });
      } catch (error) {
        results.push({ userId, success: false, error: error.message });
      }
    }

    const successCount = results.filter(r => r.success).length;

    res.json({
      success: true,
      message: `Notification sent to ${successCount}/${userIds.length} users`,
      results
    });
  } catch (error) {
    console.error('Send notification error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error while sending notification' 
    });
  }
});

// @route   POST /api/notifications/new-chapter
// @desc    Send new chapter notification (Internal/Webhook)
// @access  Private (Admin or System)
router.post('/new-chapter', [
  auth,
  body('storyId').notEmpty().withMessage('Story ID is required'),
  body('chapterNumber').isNumeric().withMessage('Chapter number must be numeric')
], async (req, res) => {
  try {
    // Check if user is admin or the request is from the system
    if (req.user.role !== 'admin' && req.user.id !== 'system') {
      return res.status(403).json({ 
        success: false, 
        message: 'Access denied. Admin privileges required.' 
      });
    }

    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        success: false, 
        message: 'Validation failed',
        errors: errors.array() 
      });
    }

    const { storyId, chapterNumber, userIds = [] } = req.body;

    const results = await notificationService.sendNewChapterNotification(
      storyId,
      chapterNumber,
      userIds
    );

    const successCount = results.filter(r => r.success).length;

    res.json({
      success: true,
      message: `New chapter notification sent to ${successCount}/${results.length} users`,
      results
    });
  } catch (error) {
    console.error('New chapter notification error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error while sending new chapter notification' 
    });
  }
});

module.exports = router;
