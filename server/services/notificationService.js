const webpush = require('web-push');
const { NotificationSubscription, NotificationLog } = require('../models/Notification');

// Configure web-push
// Note: VAPID keys will be set up later when needed
// For now, we'll skip VAPID setup to avoid blocking server startup
let webpushConfigured = false;

function configureWebPush() {
  if (webpushConfigured) return true;
  
  const vapidPublicKey = process.env.VAPID_PUBLIC_KEY;
  const vapidPrivateKey = process.env.VAPID_PRIVATE_KEY;
  
  if (vapidPublicKey && vapidPrivateKey) {
    try {
      webpush.setVapidDetails(
        'mailto:admin@truyenvui.com',
        vapidPublicKey,
        vapidPrivateKey
      );
      webpushConfigured = true;
      console.log('[Notification] Web-push configured successfully');
      return true;
    } catch (error) {
      console.error('[Notification] Failed to configure web-push:', error.message);
      return false;
    }
  }
  
  console.warn('[Notification] VAPID keys not configured. Push notifications will not work.');
  return false;
}

class NotificationService {
  // Save push subscription
  async saveSubscription(userId, subscriptionData, userAgent = null) {
    try {
      const subscription = await NotificationSubscription.findOneAndUpdate(
        { userId, endpoint: subscriptionData.endpoint },
        {
          userId,
          endpoint: subscriptionData.endpoint,
          keys: subscriptionData.keys,
          userAgent,
          isActive: true,
          lastUsed: new Date()
        },
        { upsert: true, new: true }
      );

      console.log('[Notification] Subscription saved:', subscription._id);
      return subscription;
    } catch (error) {
      console.error('[Notification] Error saving subscription:', error);
      throw error;
    }
  }

  // Remove subscription
  async removeSubscription(userId, endpoint = null) {
    try {
      const query = { userId };
      if (endpoint) {
        query.endpoint = endpoint;
      }

      await NotificationSubscription.deleteMany(query);
      console.log('[Notification] Subscription removed for user:', userId);
    } catch (error) {
      console.error('[Notification] Error removing subscription:', error);
      throw error;
    }
  }

  // Get active subscriptions for user
  async getUserSubscriptions(userId) {
    try {
      return await NotificationSubscription.find({ 
        userId, 
        isActive: true 
      });
    } catch (error) {
      console.error('[Notification] Error getting user subscriptions:', error);
      return [];
    }
  }

  // Send notification to user
  async sendToUser(userId, notificationData) {
    // Check if web-push is configured
    if (!configureWebPush()) {
      console.log('[Notification] Web-push not configured, skipping notification');
      return { success: false, reason: 'Web-push not configured' };
    }
    
    try {
      const subscriptions = await this.getUserSubscriptions(userId);
      
      if (subscriptions.length === 0) {
        console.log('[Notification] No active subscriptions for user:', userId);
        return { success: false, reason: 'No subscriptions' };
      }

      const payload = JSON.stringify({
        title: notificationData.title,
        body: notificationData.body,
        icon: notificationData.icon || '/logo192.png',
        badge: notificationData.badge || '/logo192.png',
        image: notificationData.image,
        tag: notificationData.tag,
        data: notificationData.data || {},
        actions: notificationData.actions || [],
        requireInteraction: notificationData.requireInteraction || false,
        timestamp: Date.now()
      });

      const results = [];
      
      for (const subscription of subscriptions) {
        try {
          const pushSubscription = {
            endpoint: subscription.endpoint,
            keys: subscription.keys
          };

          const result = await webpush.sendNotification(pushSubscription, payload);
          
          // Update last used
          subscription.lastUsed = new Date();
          await subscription.save();

          results.push({ success: true, subscriptionId: subscription._id });
          
          // Log successful notification
          await this.logNotification(userId, notificationData, 'delivered');
          
        } catch (error) {
          console.error('[Notification] Failed to send to subscription:', subscription._id, error);
          
          // If subscription is invalid, mark as inactive
          if (error.statusCode === 410 || error.statusCode === 404) {
            subscription.isActive = false;
            await subscription.save();
          }
          
          results.push({ 
            success: false, 
            subscriptionId: subscription._id, 
            error: error.message 
          });
          
          // Log failed notification
          await this.logNotification(userId, notificationData, 'failed', error.message);
        }
      }

      const successCount = results.filter(r => r.success).length;
      return { 
        success: successCount > 0, 
        successCount, 
        totalSubscriptions: subscriptions.length,
        results 
      };
      
    } catch (error) {
      console.error('[Notification] Error sending notification:', error);
      throw error;
    }
  }

  // Send new chapter notification
  async sendNewChapterNotification(storyId, chapterNumber, userIds = []) {
    try {
      // Get story details
      const Story = require('../models/Story');
      const story = await Story.findById(storyId);
      
      if (!story) {
        throw new Error('Story not found');
      }

      const notificationData = {
        title: `📖 Chương mới: ${story.title}`,
        body: `Chương ${chapterNumber} vừa được cập nhật!`,
        icon: story.thumbnail || '/logo192.png',
        tag: `story-${storyId}`,
        data: {
          type: 'new_chapter',
          storyId: storyId.toString(),
          chapterNumber,
          url: `/story/${storyId}/chapter/${chapterNumber}`
        },
        actions: [
          {
            action: 'read',
            title: '📖 Đọc ngay',
            icon: '/icons/read.png'
          },
          {
            action: 'later',
            title: '⏰ Đọc sau',
            icon: '/icons/bookmark.png'
          }
        ],
        requireInteraction: true
      };

      // If no specific users, send to all followers
      if (userIds.length === 0) {
        // Get followers from bookmarks
        const Bookmark = require('../models/Bookmark');
        const bookmarks = await Bookmark.find({ storyId }).distinct('userId');
        userIds = bookmarks;
      }

      const results = [];
      for (const userId of userIds) {
        try {
          const result = await this.sendToUser(userId, notificationData);
          results.push({ userId, ...result });
        } catch (error) {
          console.error(`[Notification] Failed to send to user ${userId}:`, error);
          results.push({ userId, success: false, error: error.message });
        }
      }

      console.log(`[Notification] New chapter notification sent to ${userIds.length} users`);
      return results;
      
    } catch (error) {
      console.error('[Notification] Error sending new chapter notification:', error);
      throw error;
    }
  }

  // Send test notification
  async sendTestNotification(userId) {
    const notificationData = {
      title: '🎉 TruyệnVui Test',
      body: 'Thông báo đã hoạt động! Bạn sẽ nhận được cập nhật khi có chương mới.',
      icon: '/logo192.png',
      tag: 'test-notification',
      data: { type: 'test' },
      requireInteraction: false
    };

    return await this.sendToUser(userId, notificationData);
  }

  // Log notification
  async logNotification(userId, notificationData, status = 'sent', errorMessage = null) {
    try {
      const log = new NotificationLog({
        userId,
        type: notificationData.data?.type || 'system',
        title: notificationData.title,
        body: notificationData.body,
        data: notificationData.data || {},
        status,
        errorMessage,
        sentAt: new Date()
      });

      if (status === 'delivered') {
        log.deliveredAt = new Date();
      }

      await log.save();
      return log;
    } catch (error) {
      console.error('[Notification] Error logging notification:', error);
    }
  }

  // Get notification history for user
  async getNotificationHistory(userId, page = 1, limit = 20) {
    try {
      const skip = (page - 1) * limit;
      
      const logs = await NotificationLog.find({ userId })
        .populate('data.storyId', 'title thumbnail')
        .sort({ sentAt: -1 })
        .skip(skip)
        .limit(limit);

      const total = await NotificationLog.countDocuments({ userId });

      return {
        logs,
        pagination: {
          current: page,
          total: Math.ceil(total / limit),
          hasNext: skip + logs.length < total,
          hasPrev: page > 1
        }
      };
    } catch (error) {
      console.error('[Notification] Error getting notification history:', error);
      throw error;
    }
  }

  // Clean up inactive subscriptions
  async cleanupInactiveSubscriptions() {
    try {
      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      
      const result = await NotificationSubscription.deleteMany({
        $or: [
          { isActive: false },
          { lastUsed: { $lt: thirtyDaysAgo } }
        ]
      });

      console.log(`[Notification] Cleaned up ${result.deletedCount} inactive subscriptions`);
      return result.deletedCount;
    } catch (error) {
      console.error('[Notification] Error cleaning up subscriptions:', error);
      throw error;
    }
  }

  // Get notification stats
  async getNotificationStats(userId = null) {
    try {
      const matchQuery = userId ? { userId } : {};
      
      const stats = await NotificationLog.aggregate([
        { $match: matchQuery },
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 }
          }
        }
      ]);

      const activeSubscriptions = await NotificationSubscription.countDocuments({
        isActive: true,
        ...(userId ? { userId } : {})
      });

      return {
        activeSubscriptions,
        logs: stats.reduce((acc, stat) => {
          acc[stat._id] = stat.count;
          return acc;
        }, {})
      };
    } catch (error) {
      console.error('[Notification] Error getting notification stats:', error);
      throw error;
    }
  }
}

module.exports = new NotificationService();
