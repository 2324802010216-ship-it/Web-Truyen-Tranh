const mongoose = require('mongoose');

const ChapterSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true
  },
  chapterNumber: {
    type: Number,
    required: true
  },
  content: {
    type: String,
    required: true
  },
  images: [{
    url: String,
    alt: String,
    order: Number
  }],
  story: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Story',
    required: true
  },
  views: {
    type: Number,
    default: 0
  },
  wordCount: {
    type: Number,
    default: 0
  },
  publishedAt: {
    type: Date,
    default: Date.now
  },
  isPublished: {
    type: Boolean,
    default: true
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  }
}, {
  timestamps: true
});

// Tự động tính số từ
ChapterSchema.pre('save', function(next) {
  if (this.content) {
    this.wordCount = this.content.split(/\s+/).length;
  }
  next();
});

// Index để sắp xếp chapters theo thứ tự
ChapterSchema.index({ story: 1, chapterNumber: 1 }, { unique: true });
ChapterSchema.index({ publishedAt: -1 });

module.exports = mongoose.model('Chapter', ChapterSchema);

