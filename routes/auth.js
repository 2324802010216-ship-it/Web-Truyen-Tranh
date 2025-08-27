const express = require('express');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { auth } = require('../middleware/auth');
const config = require('../config');

const router = express.Router();

// Đăng ký
router.post('/register', async (req, res) => {
  try {
    const { username, email, password } = req.body;

    // Kiểm tra user đã tồn tại
    const existingUser = await User.findOne({
      $or: [{ email }, { username }]
    });

    if (existingUser) {
      return res.status(400).json({
        message: 'Email hoặc tên đăng nhập đã được sử dụng'
      });
    }

    // Tạo user mới
    const user = new User({
      username,
      email,
      password
    });

    await user.save();

    // Tạo token
    const token = jwt.sign(
      { id: user._id },
      config.JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.status(201).json({
      token,
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        avatar: user.avatar,
        role: user.role
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Lỗi server' });
  }
});

// Đăng nhập
router.post('/login', async (req, res) => {
  try {
    const { login, password } = req.body;

    // Tìm user bằng email hoặc username
    const user = await User.findOne({
      $or: [{ email: login }, { username: login }]
    });

    if (!user) {
      return res.status(400).json({
        message: 'Thông tin đăng nhập không chính xác'
      });
    }

    // Kiểm tra password
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(400).json({
        message: 'Thông tin đăng nhập không chính xác'
      });
    }

    // Tạo token
    const token = jwt.sign(
      { id: user._id },
      config.JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.json({
      token,
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        avatar: user.avatar,
        role: user.role
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Lỗi server' });
  }
});

// Lấy thông tin user hiện tại
router.get('/me', auth, async (req, res) => {
  try {
    res.json({
      user: {
        id: req.user._id,
        username: req.user.username,
        email: req.user.email,
        avatar: req.user.avatar,
        role: req.user.role,
        preferences: req.user.preferences
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Lỗi server' });
  }
});

// Quên mật khẩu: tạo token và (giả lập) gửi email
router.post('/forgot-password', async (req, res) => {
  try {
    const { email } = req.body;
    const user = await User.findOne({ email });
    if (!user) return res.json({ message: 'Nếu email tồn tại, chúng tôi đã gửi hướng dẫn đặt lại.' });

    const crypto = require('crypto');
    const token = crypto.randomBytes(32).toString('hex');
    user.resetPasswordToken = token;
    user.resetPasswordExpires = new Date(Date.now() + 1000 * 60 * 30); // 30 phút
    await user.save();

    // TODO: Gửi email thật. Tạm trả về link qua response cho môi trường dev
    res.json({ message: 'Đã tạo yêu cầu đặt lại mật khẩu', resetLink: `/reset-password?token=${token}&email=${encodeURIComponent(email)}` });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Lỗi server' });
  }
});

// Đặt lại mật khẩu
router.post('/reset-password', async (req, res) => {
  try {
    const { email, token, password } = req.body;
    const user = await User.findOne({ email, resetPasswordToken: token, resetPasswordExpires: { $gt: new Date() } });
    if (!user) return res.status(400).json({ message: 'Token không hợp lệ hoặc đã hết hạn' });
    user.password = password;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    await user.save();
    res.json({ message: 'Đặt lại mật khẩu thành công' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Lỗi server' });
  }
});

// Gửi email xác minh (giả lập)
router.post('/send-verify-email', auth, async (req, res) => {
  try {
    if (req.user.emailVerified) return res.json({ message: 'Email đã được xác minh' });
    const crypto = require('crypto');
    const token = crypto.randomBytes(32).toString('hex');
    const user = await User.findById(req.user._id);
    user.emailVerifyToken = token;
    user.emailVerifyExpires = new Date(Date.now() + 1000 * 60 * 60 * 24);
    await user.save();
    res.json({ message: 'Đã tạo liên kết xác minh', verifyLink: `/verify-email?token=${token}` });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Lỗi server' });
  }
});

// Xác minh email
router.post('/verify-email', auth, async (req, res) => {
  try {
    const { token } = req.body;
    const user = await User.findById(req.user._id);
    if (!user || !user.emailVerifyToken || user.emailVerifyToken !== token || (user.emailVerifyExpires && user.emailVerifyExpires < new Date())) {
      return res.status(400).json({ message: 'Token xác minh không hợp lệ' });
    }
    user.emailVerified = true;
    user.emailVerifyToken = undefined;
    user.emailVerifyExpires = undefined;
    await user.save();
    res.json({ message: 'Xác minh email thành công' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Lỗi server' });
  }
});

module.exports = router;

