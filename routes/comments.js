const express = require('express');
const Comment = require('../models/Comment');
const { auth, adminAuth } = require('../middleware/auth');

const router = express.Router();

// Lấy comments của một truyện hoặc chapter
router.get('/', async (req, res) => {
  try {
    const { storyId, chapterId, page = 1, limit = 20 } = req.query;
    
    const query = {};
    if (storyId) query.story = storyId;
    if (chapterId) query.chapter = chapterId;
    
    // Chỉ lấy comment gốc (không phải reply)
    query.parentComment = null;

    const comments = await Comment.find(query)
      .populate('user', 'username avatar')
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    // Lấy replies cho mỗi comment
    const commentsWithReplies = await Promise.all(
      comments.map(async (comment) => {
        const replies = await Comment.find({ parentComment: comment._id })
          .populate('user', 'username avatar')
          .sort({ createdAt: 1 });
        
        return {
          ...comment.toObject(),
          replies
        };
      })
    );

    const total = await Comment.countDocuments(query);

    res.json({
      comments: commentsWithReplies,
      currentPage: page,
      totalPages: Math.ceil(total / limit),
      totalComments: total
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Lỗi server' });
  }
});

// Tạo comment mới
router.post('/', auth, async (req, res) => {
  try {
    const { content, storyId, chapterId, parentCommentId } = req.body;

    const comment = new Comment({
      content,
      user: req.user._id,
      story: storyId,
      chapter: chapterId,
      parentComment: parentCommentId
    });

    await comment.save();
    
    const populatedComment = await Comment.findById(comment._id)
      .populate('user', 'username avatar');

    res.status(201).json(populatedComment);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Lỗi server' });
  }
});

// Like/Unlike comment
router.post('/:id/like', auth, async (req, res) => {
  try {
    const comment = await Comment.findById(req.params.id);
    
    if (!comment) {
      return res.status(404).json({ message: 'Không tìm thấy bình luận' });
    }

    const isLiked = comment.likedBy.includes(req.user._id);
    
    if (isLiked) {
      // Unlike
      comment.likedBy.pull(req.user._id);
      comment.likes -= 1;
    } else {
      // Like
      comment.likedBy.push(req.user._id);
      comment.likes += 1;
    }

    await comment.save();

    res.json({
      likes: comment.likes,
      isLiked: !isLiked
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Lỗi server' });
  }
});

// Sửa comment
router.put('/:id', auth, async (req, res) => {
  try {
    const { content } = req.body;
    
    const comment = await Comment.findById(req.params.id);
    
    if (!comment) {
      return res.status(404).json({ message: 'Không tìm thấy bình luận' });
    }

    // Chỉ cho phép tác giả sửa comment
    if (comment.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Không có quyền sửa bình luận này' });
    }

    comment.content = content;
    comment.isEdited = true;
    comment.editedAt = new Date();

    await comment.save();

    const populatedComment = await Comment.findById(comment._id)
      .populate('user', 'username avatar');

    res.json(populatedComment);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Lỗi server' });
  }
});

// Update comment (Admin only)
router.put('/:id', adminAuth, async (req, res) => {
  try {
    const { content, isHidden, isModerated, moderationReason } = req.body;
    const updateData = {};
    
    if (content !== undefined) updateData.content = content;
    if (isHidden !== undefined) updateData.isHidden = isHidden;
    if (isModerated !== undefined) updateData.isModerated = isModerated;
    if (moderationReason !== undefined) updateData.moderationReason = moderationReason;
    
    const comment = await Comment.findByIdAndUpdate(
      req.params.id,
      updateData,
      { new: true }
    ).populate('user', 'username avatar');

    if (!comment) {
      return res.status(404).json({ message: 'Không tìm thấy bình luận' });
    }

    res.json(comment);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Lỗi server' });
  }
});

// Moderate comment (Admin only)
router.patch('/:id/moderate', adminAuth, async (req, res) => {
  try {
    const { action, reason } = req.body;
    const comment = await Comment.findById(req.params.id);
    
    if (!comment) {
      return res.status(404).json({ message: 'Không tìm thấy bình luận' });
    }

    switch (action) {
      case 'hide':
        comment.isHidden = true;
        comment.moderationReason = reason;
        break;
      case 'show':
        comment.isHidden = false;
        comment.moderationReason = undefined;
        break;
      case 'approve':
        comment.isModerated = true;
        comment.moderationReason = reason;
        break;
      case 'reject':
        comment.isHidden = true;
        comment.isModerated = true;
        comment.moderationReason = reason;
        break;
      default:
        return res.status(400).json({ message: 'Hành động không hợp lệ' });
    }

    await comment.save();
    const updatedComment = await Comment.findById(req.params.id).populate('user', 'username avatar');
    
    res.json(updatedComment);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Lỗi server' });
  }
});

// Get comments for moderation (Admin only)
router.get('/moderation', adminAuth, async (req, res) => {
  try {
    const { page = 1, limit = 20, status, search } = req.query;
    const query = {};

    if (status && status !== 'all') {
      if (status === 'hidden') query.isHidden = true;
      if (status === 'pending') query.isModerated = false;
      if (status === 'flagged') query.moderationReason = { $exists: true, $ne: null };
    }

    if (search) {
      query.$or = [
        { content: { $regex: search, $options: 'i' } },
        { moderationReason: { $regex: search, $options: 'i' } }
      ];
    }

    const comments = await Comment.find(query)
      .populate('user', 'username avatar role')
      .populate('story', 'title')
      .populate('chapter', 'title chapterNumber')
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Comment.countDocuments(query);

    res.json({
      comments,
      currentPage: page,
      totalPages: Math.ceil(total / limit),
      totalComments: total
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Lỗi server' });
  }
});

// Xóa comment
router.delete('/:id', auth, async (req, res) => {
  try {
    const comment = await Comment.findById(req.params.id);
    
    if (!comment) {
      return res.status(404).json({ message: 'Không tìm thấy bình luận' });
    }

    // Chỉ cho phép tác giả hoặc admin xóa comment
    if (comment.user.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Không có quyền xóa bình luận này' });
    }

    await Comment.findByIdAndDelete(req.params.id);

    // Xóa tất cả replies
    await Comment.deleteMany({ parentComment: req.params.id });

    res.json({ message: 'Đã xóa bình luận thành công' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Lỗi server' });
  }
});

module.exports = router;

