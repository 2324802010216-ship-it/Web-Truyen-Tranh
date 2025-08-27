const mongoose = require('mongoose');

const StorySchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true
  },
  author: {
    type: String,
    required: true,
    trim: true
  },
  description: {
    type: String,
    required: true
  },
  cover: {
    type: String,
    required: true
  },
  genres: [{
    type: String,
    enum: [
      'Hành động', 'Phiêu lưu', 'Hài hước', 'Drama', 'Lãng mạn', 
      'Học đường', 'Siêu nhiên', 'Kinh dị', 'Trinh thám', 'Khoa học viễn tưởng',
      'Fantasy', 'Slice of Life', 'Thể thao', 'Âm nhạc', 'Isekai'
    ]
  }],
  status: {
    type: String,
    enum: ['Đang tiến hành', 'Hoàn thành', 'Tạm ngưng'],
    default: 'Đang tiến hành'
  },
  views: {
    type: Number,
    default: 0
  },
  likes: {
    type: Number,
    default: 0
  },
  rating: {
    average: {
      type: Number,
      default: 0,
      min: 0,
      max: 5
    },
    count: {
      type: Number,
      default: 0
    }
  },
  tags: [String],
  alternativeNames: [String],
  yearReleased: Number,
  language: {
    type: String,
    default: 'Tiếng Việt'
  },
  isAdult: {
    type: Boolean,
    default: false
  },
  contentRating: {
    type: String,
    enum: ['G', 'PG', 'PG-13', 'R', 'NC-17'],
    default: 'G'
  },
  requiresAgeVerification: {
    type: Boolean,
    default: false
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  lastUpdated: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true
});

// Index để tìm kiếm nhanh hơn
StorySchema.index({ title: 'text', author: 'text', description: 'text' });
StorySchema.index({ genres: 1 });
StorySchema.index({ status: 1 });
StorySchema.index({ views: -1 });
StorySchema.index({ 'rating.average': -1 });

module.exports = mongoose.model('Story', StorySchema);

