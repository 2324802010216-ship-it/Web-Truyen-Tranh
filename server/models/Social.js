const mongoose = require('mongoose');

// User Follow Schema
const userFollowSchema = new mongoose.Schema({
  follower: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  following: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  followedAt: {
    type: Date,
    default: Date.now
  },
  status: {
    type: String,
    enum: ['ACTIVE', 'BLOCKED'],
    default: 'ACTIVE'
  },
  notification: {
    type: Boolean,
    default: true // Nhận thông báo khi người này có hoạt động
  }
}, {
  timestamps: true
});

// User Activity Schema - For activity feed
const userActivitySchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  activityType: {
    type: String,
    enum: [
      'STORY_BOOKMARK', 'STORY_RATE', 'STORY_COMMENT', 'STORY_SHARE',
      'STORY_PUBLISH', 'CHAPTER_PUBLISH', 'USER_FOLLOW', 'ACHIEVEMENT_UNLOCK',
      'DONATION_MADE', 'REVIEW_POSTED'
    ],
    required: true
  },
  targetId: {
    type: mongoose.Schema.Types.ObjectId,
    required: true // ID của story, chapter, user, v.v.
  },
  targetType: {
    type: String,
    enum: ['Story', 'Chapter', 'User', 'Comment', 'Achievement'],
    required: true
  },
  metadata: {
    title: String,       // Tên story/chapter
    coverImage: String,  // Ảnh bìa
    rating: Number,      // Rating nếu là rate story
    comment: String,     // Comment text (trích dẫn)
    achievement: String, // Tên achievement
    amount: Number,      // Số tiền donation
    description: String  // Mô tả hoạt động
  },
  privacy: {
    type: String,
    enum: ['PUBLIC', 'FOLLOWERS', 'PRIVATE'],
    default: 'PUBLIC'
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true
});

// Reading Club Schema
const readingClubSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100
  },
  description: {
    type: String,
    maxlength: 500
  },
  creator: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  members: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    role: {
      type: String,
      enum: ['ADMIN', 'MODERATOR', 'MEMBER'],
      default: 'MEMBER'
    },
    joinedAt: {
      type: Date,
      default: Date.now
    }
  }],
  coverImage: {
    type: String
  },
  isPublic: {
    type: Boolean,
    default: true
  },
  maxMembers: {
    type: Number,
    default: 500,
    max: 1000
  },
  tags: [{
    type: String,
    maxlength: 20
  }],
  currentBook: {
    storyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Story'
    },
    startDate: Date,
    targetDate: Date,
    progress: {
      type: Number,
      default: 0,
      min: 0,
      max: 100
    }
  },
  stats: {
    totalMembers: {
      type: Number,
      default: 0
    },
    totalDiscussions: {
      type: Number,
      default: 0
    },
    totalBooksRead: {
      type: Number,
      default: 0
    }
  },
  settings: {
    allowInvites: {
      type: Boolean,
      default: true
    },
    autoApproveMembers: {
      type: Boolean,
      default: true
    },
    allowBookSuggestions: {
      type: Boolean,
      default: true
    }
  }
}, {
  timestamps: true
});

// Club Discussion Schema
const clubDiscussionSchema = new mongoose.Schema({
  club: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'ReadingClub',
    required: true
  },
  title: {
    type: String,
    required: true,
    trim: true,
    maxlength: 200
  },
  content: {
    type: String,
    required: true,
    maxlength: 2000
  },
  author: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  relatedStory: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Story'
  },
  relatedChapter: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Chapter'
  },
  discussionType: {
    type: String,
    enum: ['GENERAL', 'BOOK_REVIEW', 'CHAPTER_DISCUSSION', 'RECOMMENDATION', 'ANNOUNCEMENT'],
    default: 'GENERAL'
  },
  tags: [{
    type: String,
    maxlength: 20
  }],
  isPinned: {
    type: Boolean,
    default: false
  },
  isLocked: {
    type: Boolean,
    default: false
  },
  replies: [{
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    content: {
      type: String,
      maxlength: 1000
    },
    createdAt: {
      type: Date,
      default: Date.now
    },
    likes: [{
      user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      },
      likedAt: {
        type: Date,
        default: Date.now
      }
    }]
  }],
  likes: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    likedAt: {
      type: Date,
      default: Date.now
    }
  }],
  stats: {
    views: {
      type: Number,
      default: 0
    },
    replies: {
      type: Number,
      default: 0
    },
    likes: {
      type: Number,
      default: 0
    }
  }
}, {
  timestamps: true
});

// User Social Stats Schema
const userSocialStatsSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true
  },
  followers: {
    type: Number,
    default: 0
  },
  following: {
    type: Number,
    default: 0
  },
  storiesBookmarked: {
    type: Number,
    default: 0
  },
  storiesRated: {
    type: Number,
    default: 0
  },
  commentsPosted: {
    type: Number,
    default: 0
  },
  clubsJoined: {
    type: Number,
    default: 0
  },
  discussionsStarted: {
    type: Number,
    default: 0
  },
  totalReadingTime: {
    type: Number,
    default: 0 // in minutes
  },
  streakDays: {
    type: Number,
    default: 0
  },
  lastActiveDate: {
    type: Date,
    default: Date.now
  },
  achievements: [{
    type: String,
    achievedAt: {
      type: Date,
      default: Date.now
    }
  }]
}, {
  timestamps: true
});

// Indexes for better performance
userFollowSchema.index({ follower: 1, following: 1 }, { unique: true });
userFollowSchema.index({ follower: 1, followedAt: -1 });
userFollowSchema.index({ following: 1, followedAt: -1 });

userActivitySchema.index({ user: 1, createdAt: -1 });
userActivitySchema.index({ activityType: 1, createdAt: -1 });
userActivitySchema.index({ targetId: 1, targetType: 1 });
userActivitySchema.index({ privacy: 1, createdAt: -1 });

readingClubSchema.index({ creator: 1 });
readingClubSchema.index({ isPublic: 1, createdAt: -1 });
readingClubSchema.index({ tags: 1 });
readingClubSchema.index({ 'stats.totalMembers': -1 });

clubDiscussionSchema.index({ club: 1, createdAt: -1 });
clubDiscussionSchema.index({ author: 1, createdAt: -1 });
clubDiscussionSchema.index({ discussionType: 1, createdAt: -1 });
clubDiscussionSchema.index({ isPinned: -1, createdAt: -1 });

// Methods for UserFollow
userFollowSchema.statics.isFollowing = async function(followerId, followingId) {
  const follow = await this.findOne({
    follower: followerId,
    following: followingId,
    status: 'ACTIVE'
  });
  return !!follow;
};

userFollowSchema.statics.getFollowersCount = async function(userId) {
  return await this.countDocuments({ following: userId, status: 'ACTIVE' });
};

userFollowSchema.statics.getFollowingCount = async function(userId) {
  return await this.countDocuments({ follower: userId, status: 'ACTIVE' });
};

// Methods for UserActivity
userActivitySchema.statics.createActivity = async function(userId, activityType, targetId, targetType, metadata = {}, privacy = 'PUBLIC') {
  return await this.create({
    user: userId,
    activityType,
    targetId,
    targetType,
    metadata,
    privacy
  });
};

userActivitySchema.statics.getActivityFeed = async function(userId, followingIds, limit = 20, skip = 0) {
  return await this.find({
    user: { $in: [userId, ...followingIds] },
    privacy: { $in: ['PUBLIC', 'FOLLOWERS'] }
  })
  .populate('user', 'username avatar')
  .sort({ createdAt: -1 })
  .limit(limit)
  .skip(skip);
};

// Methods for ReadingClub
readingClubSchema.methods.addMember = async function(userId, role = 'MEMBER') {
  if (this.members.length >= this.maxMembers) {
    throw new Error('Club đã đủ thành viên');
  }
  
  const existingMember = this.members.find(m => m.user.toString() === userId.toString());
  if (existingMember) {
    throw new Error('Đã là thành viên của club');
  }
  
  this.members.push({ user: userId, role });
  this.stats.totalMembers = this.members.length;
  return await this.save();
};

readingClubSchema.methods.removeMember = async function(userId) {
  this.members = this.members.filter(m => m.user.toString() !== userId.toString());
  this.stats.totalMembers = this.members.length;
  return await this.save();
};

readingClubSchema.methods.isMember = function(userId) {
  return this.members.some(m => m.user.toString() === userId.toString());
};

readingClubSchema.methods.getMemberRole = function(userId) {
  const member = this.members.find(m => m.user.toString() === userId.toString());
  return member ? member.role : null;
};

// Methods for UserSocialStats
userSocialStatsSchema.statics.updateFollowStats = async function(userId, isFollowing) {
  const increment = isFollowing ? 1 : -1;
  return await this.findOneAndUpdate(
    { user: userId },
    { $inc: { following: increment } },
    { new: true, upsert: true }
  );
};

userSocialStatsSchema.statics.updateFollowerStats = async function(userId, isFollowing) {
  const increment = isFollowing ? 1 : -1;
  return await this.findOneAndUpdate(
    { user: userId },
    { $inc: { followers: increment } },
    { new: true, upsert: true }
  );
};

userSocialStatsSchema.statics.updateActivity = async function(userId, activityType) {
  const update = { lastActiveDate: new Date() };
  
  switch (activityType) {
    case 'STORY_BOOKMARK':
      update.$inc = { storiesBookmarked: 1 };
      break;
    case 'STORY_RATE':
      update.$inc = { storiesRated: 1 };
      break;
    case 'STORY_COMMENT':
      update.$inc = { commentsPosted: 1 };
      break;
    default:
      break;
  }
  
  return await this.findOneAndUpdate(
    { user: userId },
    update,
    { new: true, upsert: true }
  );
};

// Create models
const UserFollow = mongoose.model('UserFollow', userFollowSchema);
const UserActivity = mongoose.model('UserActivity', userActivitySchema);
const ReadingClub = mongoose.model('ReadingClub', readingClubSchema);
const ClubDiscussion = mongoose.model('ClubDiscussion', clubDiscussionSchema);
const UserSocialStats = mongoose.model('UserSocialStats', userSocialStatsSchema);

module.exports = {
  UserFollow,
  UserActivity,
  ReadingClub,
  ClubDiscussion,
  UserSocialStats
};



