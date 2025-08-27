const mongoose = require('mongoose');

const notificationSubscriptionSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  endpoint: {
    type: String,
    required: true
  },
  keys: {
    p256dh: {
      type: String,
      required: true
    },
    auth: {
      type: String,
      required: true
    }
  },
  userAgent: String,
  isActive: {
    type: Boolean,
    default: true
  },
  lastUsed: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true
});

// Ensure unique subscription per user and endpoint
notificationSubscriptionSchema.index({ userId: 1, endpoint: 1 }, { unique: true });

const notificationLogSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  type: {
    type: String,
    enum: ['new_chapter', 'story_update', 'comment_reply', 'system', 'test'],
    required: true
  },
  title: {
    type: String,
    required: true
  },
  body: {
    type: String,
    required: true
  },
  data: {
    storyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Story' },
    chapterId: { type: mongoose.Schema.Types.ObjectId, ref: 'Chapter' },
    commentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Comment' },
    chapterNumber: Number,
    url: String,
    actionType: String
  },
  status: {
    type: String,
    enum: ['sent', 'delivered', 'failed', 'clicked'],
    default: 'sent'
  },
  sentAt: {
    type: Date,
    default: Date.now
  },
  deliveredAt: Date,
  clickedAt: Date,
  errorMessage: String
}, {
  timestamps: true
});

// Index for querying user notifications
notificationLogSchema.index({ userId: 1, sentAt: -1 });
notificationLogSchema.index({ type: 1, sentAt: -1 });

const NotificationSubscription = mongoose.model('NotificationSubscription', notificationSubscriptionSchema);
const NotificationLog = mongoose.model('NotificationLog', notificationLogSchema);

module.exports = {
  NotificationSubscription,
  NotificationLog
};



