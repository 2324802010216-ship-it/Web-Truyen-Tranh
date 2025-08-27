const mongoose = require('mongoose');

const ReportSchema = new mongoose.Schema({
  story: { type: mongoose.Schema.Types.ObjectId, ref: 'Story' },
  chapter: { type: mongoose.Schema.Types.ObjectId, ref: 'Chapter' },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  type: { type: String, enum: ['missing_images','wrong_order','typo','other'], default: 'other' },
  message: { type: String, trim: true },
  status: { type: String, enum: ['open','reviewing','resolved','dismissed'], default: 'open' }
}, { timestamps: true });

ReportSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model('Report', ReportSchema);










