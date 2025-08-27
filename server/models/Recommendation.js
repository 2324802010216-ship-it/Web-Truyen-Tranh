const mongoose = require('mongoose');

// User Preferences Schema
const userPreferenceSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true
  },
  preferredGenres: [{
    genre: {
      type: String,
      required: true
    },
    weight: {
      type: Number,
      default: 1,
      min: 0,
      max: 10
    }
  }],
  preferredAuthors: [{
    author: {
      type: String,
      required: true
    },
    weight: {
      type: Number,
      default: 1,
      min: 0,
      max: 10
    }
  }],
  preferredTags: [{
    tag: {
      type: String,
      required: true
    },
    weight: {
      type: Number,
      default: 1,
      min: 0,
      max: 10
    }
  }],
  readingSpeed: {
    type: Number,
    default: 50, // chapters per week
    min: 1
  },
  preferredStoryLength: {
    type: String,
    enum: ['SHORT', 'MEDIUM', 'LONG', 'ANY'],
    default: 'ANY'
  },
  preferredStatus: {
    type: String,
    enum: ['ONGOING', 'COMPLETED', 'ANY'],
    default: 'ANY'
  },
  avoidGenres: [{
    type: String
  }],
  lastUpdated: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true
});

// User Interaction Schema (for collaborative filtering)
const userInteractionSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  storyId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Story',
    required: true
  },
  interactionType: {
    type: String,
    enum: ['VIEW', 'BOOKMARK', 'READ', 'RATE', 'COMMENT', 'SHARE', 'LIKE'],
    required: true
  },
  interactionValue: {
    type: Number,
    default: 1,
    min: 0,
    max: 10
  },
  metadata: {
    chaptersRead: Number,
    timeSpent: Number, // in minutes
    rating: Number,
    completedReading: Boolean,
    deviceType: String,
    sessionId: String
  },
  timestamp: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true
});

// Story Similarity Schema (content-based filtering)
const storySimilaritySchema = new mongoose.Schema({
  storyId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Story',
    required: true
  },
  similarStories: [{
    storyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Story',
      required: true
    },
    similarityScore: {
      type: Number,
      required: true,
      min: 0,
      max: 1
    },
    similarityFactors: {
      genreScore: Number,
      authorScore: Number,
      tagScore: Number,
      descriptionScore: Number,
      userBehaviorScore: Number
    }
  }],
  lastCalculated: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true
});

// Recommendation Result Schema
const recommendationResultSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  recommendations: [{
    storyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Story',
      required: true
    },
    score: {
      type: Number,
      required: true,
      min: 0,
      max: 1
    },
    reasoning: [{
      factor: {
        type: String,
        enum: ['GENRE_MATCH', 'AUTHOR_MATCH', 'TAG_MATCH', 'SIMILAR_USERS', 'TRENDING', 'NEW_RELEASE', 'COMPLETION_RATE']
      },
      weight: Number,
      description: String
    }],
    algorithmUsed: {
      type: String,
      enum: ['COLLABORATIVE', 'CONTENT_BASED', 'HYBRID', 'POPULARITY', 'TRENDING'],
      required: true
    }
  }],
  algorithmMetrics: {
    contentBasedWeight: Number,
    collaborativeWeight: Number,
    popularityWeight: Number,
    diversityScore: Number,
    freshnessScore: Number
  },
  generatedAt: {
    type: Date,
    default: Date.now
  },
  expiresAt: {
    type: Date,
    default: () => new Date(Date.now() + 6 * 60 * 60 * 1000) // 6 hours
  }
}, {
  timestamps: true
});

// Trending Stories Schema
const trendingStorySchema = new mongoose.Schema({
  storyId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Story',
    required: true
  },
  trendingScore: {
    type: Number,
    required: true,
    min: 0
  },
  metrics: {
    viewCount: Number,
    bookmarkCount: Number,
    commentCount: Number,
    ratingCount: Number,
    averageRating: Number,
    recentViews: Number, // views in last 24h
    growthRate: Number, // percentage growth
    velocity: Number, // views per hour
    engagement: Number // comments + bookmarks per view
  },
  timeframe: {
    type: String,
    enum: ['HOURLY', 'DAILY', 'WEEKLY', 'MONTHLY'],
    required: true
  },
  calculatedAt: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true
});

// Add indexes for better performance
userInteractionSchema.index({ userId: 1, storyId: 1 });
userInteractionSchema.index({ userId: 1, timestamp: -1 });
userInteractionSchema.index({ storyId: 1, interactionType: 1 });
userInteractionSchema.index({ timestamp: -1 });

storySimilaritySchema.index({ storyId: 1 });
storySimilaritySchema.index({ 'similarStories.storyId': 1 });

recommendationResultSchema.index({ userId: 1, generatedAt: -1 });
recommendationResultSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

trendingStorySchema.index({ timeframe: 1, trendingScore: -1 });
trendingStorySchema.index({ storyId: 1, timeframe: 1 });

// Methods for UserPreference
userPreferenceSchema.methods.updateFromInteractions = function(interactions) {
  // Update preferences based on user interactions
  const genreCount = {};
  const authorCount = {};
  const tagCount = {};
  
  interactions.forEach(interaction => {
    if (interaction.storyId && interaction.storyId.genres) {
      interaction.storyId.genres.forEach(genre => {
        genreCount[genre] = (genreCount[genre] || 0) + interaction.interactionValue;
      });
    }
    
    if (interaction.storyId && interaction.storyId.author) {
      const author = interaction.storyId.author;
      authorCount[author] = (authorCount[author] || 0) + interaction.interactionValue;
    }
    
    if (interaction.storyId && interaction.storyId.tags) {
      interaction.storyId.tags.forEach(tag => {
        tagCount[tag] = (tagCount[tag] || 0) + interaction.interactionValue;
      });
    }
  });
  
  // Update preferred genres
  this.preferredGenres = Object.entries(genreCount)
    .map(([genre, count]) => ({
      genre,
      weight: Math.min(count / 10, 10) // Normalize to 0-10 scale
    }))
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 10); // Keep top 10
  
  // Update preferred authors
  this.preferredAuthors = Object.entries(authorCount)
    .map(([author, count]) => ({
      author,
      weight: Math.min(count / 5, 10)
    }))
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 10);
  
  // Update preferred tags
  this.preferredTags = Object.entries(tagCount)
    .map(([tag, count]) => ({
      tag,
      weight: Math.min(count / 5, 10)
    }))
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 15);
  
  this.lastUpdated = new Date();
  return this.save();
};

// Methods for UserInteraction
userInteractionSchema.statics.getInteractionScore = function(interactionType, metadata = {}) {
  const baseScores = {
    'VIEW': 1,
    'BOOKMARK': 5,
    'READ': 3,
    'RATE': 4,
    'COMMENT': 6,
    'SHARE': 7,
    'LIKE': 2
  };
  
  let score = baseScores[interactionType] || 1;
  
  // Adjust score based on metadata
  if (metadata.rating && interactionType === 'RATE') {
    score = metadata.rating; // Use actual rating
  }
  
  if (metadata.chaptersRead && metadata.chaptersRead > 5) {
    score *= 1.5; // Bonus for reading multiple chapters
  }
  
  if (metadata.completedReading) {
    score *= 2; // Big bonus for completing
  }
  
  return Math.min(score, 10);
};

// Methods for TrendingStory
trendingStorySchema.statics.calculateTrendingScore = function(metrics, timeframe) {
  const weights = {
    HOURLY: { views: 0.4, bookmarks: 0.2, comments: 0.2, rating: 0.1, velocity: 0.1 },
    DAILY: { views: 0.3, bookmarks: 0.25, comments: 0.2, rating: 0.15, growth: 0.1 },
    WEEKLY: { views: 0.25, bookmarks: 0.3, comments: 0.2, rating: 0.2, engagement: 0.05 },
    MONTHLY: { views: 0.2, bookmarks: 0.3, comments: 0.2, rating: 0.25, engagement: 0.05 }
  };
  
  const w = weights[timeframe] || weights.DAILY;
  
  let score = 0;
  score += (metrics.viewCount || 0) * w.views * 0.001; // Normalize views
  score += (metrics.bookmarkCount || 0) * w.bookmarks * 0.1;
  score += (metrics.commentCount || 0) * w.comments * 0.5;
  score += (metrics.averageRating || 0) * w.rating * 10;
  score += (metrics.velocity || 0) * (w.velocity || 0) * 0.01;
  score += (metrics.growthRate || 0) * (w.growth || 0) * 0.1;
  score += (metrics.engagement || 0) * (w.engagement || 0) * 10;
  
  return Math.max(score, 0);
};

// Create models
const UserPreference = mongoose.model('UserPreference', userPreferenceSchema);
const UserInteraction = mongoose.model('UserInteraction', userInteractionSchema);
const StorySimilarity = mongoose.model('StorySimilarity', storySimilaritySchema);
const RecommendationResult = mongoose.model('RecommendationResult', recommendationResultSchema);
const TrendingStory = mongoose.model('TrendingStory', trendingStorySchema);

module.exports = {
  UserPreference,
  UserInteraction,
  StorySimilarity,
  RecommendationResult,
  TrendingStory
};



