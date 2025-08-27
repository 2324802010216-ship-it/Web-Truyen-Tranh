const express = require('express');
const router = express.Router();
const DonationService = require('../server/services/donationService');
const auth = require('../middleware/auth');
const { body, validationResult } = require('express-validator');

const donationService = new DonationService();

// Initialize default packages (run once)
donationService.initializeDefaultPackages();

// @route   GET /api/donations/packages
// @desc    Get all donation packages
// @access  Public
router.get('/packages', async (req, res) => {
  try {
    const packages = await donationService.getDonationPackages();
    res.json({
      success: true,
      data: packages
    });
  } catch (error) {
    console.error('[Donations API] Error getting packages:', error);
    res.status(500).json({
      success: false,
      message: 'Có lỗi khi tải danh sách gói ủng hộ'
    });
  }
});

// @route   POST /api/donations/create
// @desc    Create a donation
// @access  Private
router.post('/create', auth, async (req, res) => {
  try {
    // Basic validation
    if (!req.body.packageId || !req.body.paymentMethod) {
      return res.status(400).json({
        success: false,
        message: 'Thiếu thông tin bắt buộc'
      });
    }

    const { packageId, paymentMethod, donorInfo, message, isPublic = true } = req.body;
    const userId = req.user.id;

    // Create donation transaction
    const donation = await donationService.createDonation(
      userId,
      packageId,
      donorInfo,
      paymentMethod,
      message
    );

    donation.isPublic = isPublic;
    await donation.save();

    let paymentResult;

    if (paymentMethod === 'VNPAY') {
      paymentResult = await donationService.createVNPayPayment(req, donation._id);
    } else if (paymentMethod === 'MOMO') {
      paymentResult = await donationService.createMoMoPayment(donation._id);
    }

    if (paymentResult.success) {
      res.json({
        success: true,
        data: {
          donationId: donation._id,
          transactionId: donation.transactionId,
          paymentUrl: paymentResult.paymentUrl,
          qrCodeUrl: paymentResult.qrCodeUrl,
          deeplink: paymentResult.deeplink
        }
      });
    } else {
      res.status(400).json({
        success: false,
        message: 'Có lỗi khi tạo link thanh toán'
      });
    }
  } catch (error) {
    console.error('[Donations API] Error creating donation:', error);
    res.status(500).json({
      success: false,
      message: 'Có lỗi khi tạo donation'
    });
  }
});

// @route   GET /api/donations/vnpay/return
// @desc    VNPay return URL handler
// @access  Public
router.get('/vnpay/return', async (req, res) => {
  try {
    const vnpParams = req.query;
    const result = await donationService.processVNPayReturn(vnpParams);

    if (result.success) {
      // Redirect to success page
      res.redirect(`${process.env.CLIENT_URL || 'http://localhost:3000'}/donation/success?transactionId=${result.donation.transactionId}`);
    } else {
      // Redirect to failure page
      res.redirect(`${process.env.CLIENT_URL || 'http://localhost:3000'}/donation/failed?transactionId=${result.donation.transactionId}&error=${encodeURIComponent(result.error)}`);
    }
  } catch (error) {
    console.error('[Donations API] Error processing VNPay return:', error);
    res.redirect(`${process.env.CLIENT_URL || 'http://localhost:3000'}/donation/failed?error=${encodeURIComponent('Có lỗi xử lý thanh toán')}`);
  }
});

// @route   POST /api/donations/vnpay/ipn
// @desc    VNPay IPN handler
// @access  Public
router.post('/vnpay/ipn', async (req, res) => {
  try {
    const vnpParams = req.body;
    const result = await donationService.processVNPayReturn(vnpParams);

    if (result.success) {
      res.json({ RspCode: '00', Message: 'Success' });
    } else {
      res.json({ RspCode: '01', Message: 'Failed' });
    }
  } catch (error) {
    console.error('[Donations API] Error processing VNPay IPN:', error);
    res.json({ RspCode: '99', Message: 'Error' });
  }
});

// @route   GET /api/donations/momo/return
// @desc    MoMo return URL handler  
// @access  Public
router.get('/momo/return', async (req, res) => {
  try {
    const momoParams = req.query;
    const result = await donationService.processMoMoReturn(momoParams);

    if (result.success) {
      res.redirect(`${process.env.CLIENT_URL || 'http://localhost:3000'}/donation/success?transactionId=${result.donation.transactionId}`);
    } else {
      res.redirect(`${process.env.CLIENT_URL || 'http://localhost:3000'}/donation/failed?transactionId=${result.donation.transactionId}&error=${encodeURIComponent(result.error)}`);
    }
  } catch (error) {
    console.error('[Donations API] Error processing MoMo return:', error);
    res.redirect(`${process.env.CLIENT_URL || 'http://localhost:3000'}/donation/failed?error=${encodeURIComponent('Có lỗi xử lý thanh toán')}`);
  }
});

// @route   POST /api/donations/momo/ipn
// @desc    MoMo IPN handler
// @access  Public
router.post('/momo/ipn', async (req, res) => {
  try {
    const momoData = req.body;
    const result = await donationService.processMoMoReturn(momoData);

    if (result.success) {
      res.json({ resultCode: 0, message: 'Success' });
    } else {
      res.json({ resultCode: 1, message: 'Failed' });
    }
  } catch (error) {
    console.error('[Donations API] Error processing MoMo IPN:', error);
    res.json({ resultCode: 99, message: 'Error' });
  }
});

// @route   GET /api/donations/my-donations
// @desc    Get user's donations
// @access  Private
router.get('/my-donations', auth, async (req, res) => {
  try {
    const userId = req.user.id;
    const limit = parseInt(req.query.limit) || 20;
    const offset = parseInt(req.query.offset) || 0;

    const result = await donationService.getUserDonations(userId, limit, offset);

    res.json({
      success: true,
      data: result.donations,
      pagination: {
        total: result.total,
        limit,
        offset,
        hasMore: result.hasMore
      }
    });
  } catch (error) {
    console.error('[Donations API] Error getting user donations:', error);
    res.status(500).json({
      success: false,
      message: 'Có lỗi khi tải lịch sử ủng hộ'
    });
  }
});

// @route   GET /api/donations/my-benefits
// @desc    Get user's donor benefits
// @access  Private
router.get('/my-benefits', auth, async (req, res) => {
  try {
    const userId = req.user.id;
    const benefits = await donationService.getDonorBenefits(userId);

    res.json({
      success: true,
      data: benefits
    });
  } catch (error) {
    console.error('[Donations API] Error getting donor benefits:', error);
    res.status(500).json({
      success: false,
      message: 'Có lỗi khi tải thông tin quyền lợi'
    });
  }
});

// @route   GET /api/donations/recent
// @desc    Get recent public donations
// @access  Public
router.get('/recent', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 20;
    const donations = await donationService.getRecentDonations(limit);

    res.json({
      success: true,
      data: donations
    });
  } catch (error) {
    console.error('[Donations API] Error getting recent donations:', error);
    res.status(500).json({
      success: false,
      message: 'Có lỗi khi tải danh sách ủng hộ gần đây'
    });
  }
});

// @route   GET /api/donations/top-donors
// @desc    Get top donors
// @access  Public
router.get('/top-donors', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 10;
    const topDonors = await donationService.getTopDonors(limit);

    res.json({
      success: true,
      data: topDonors
    });
  } catch (error) {
    console.error('[Donations API] Error getting top donors:', error);
    res.status(500).json({
      success: false,
      message: 'Có lỗi khi tải danh sách top donors'
    });
  }
});

// @route   GET /api/donations/stats
// @desc    Get donation statistics
// @access  Public
router.get('/stats', async (req, res) => {
  try {
    const stats = await donationService.getDonationStats();

    res.json({
      success: true,
      data: stats
    });
  } catch (error) {
    console.error('[Donations API] Error getting donation stats:', error);
    res.status(500).json({
      success: false,
      message: 'Có lỗi khi tải thống kê'
    });
  }
});

// @route   GET /api/donations/transaction/:transactionId
// @desc    Get donation transaction details
// @access  Private
router.get('/transaction/:transactionId', auth, async (req, res) => {
  try {
    const { transactionId } = req.params;
    const userId = req.user.id;

    const { DonationTransaction } = require('../server/models/Donation');
    const donation = await DonationTransaction.findOne({
      transactionId,
      userId
    }).populate('packageId');

    if (!donation) {
      return res.status(404).json({
        success: false,
        message: 'Không tìm thấy giao dịch'
      });
    }

    res.json({
      success: true,
      data: donation
    });
  } catch (error) {
    console.error('[Donations API] Error getting transaction:', error);
    res.status(500).json({
      success: false,
      message: 'Có lỗi khi tải thông tin giao dịch'
    });
  }
});

// Admin routes

// @route   GET /api/donations/admin/all
// @desc    Get all donations (Admin only)
// @access  Private (Admin)
router.get('/admin/all', auth, async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    const limit = parseInt(req.query.limit) || 50;
    const offset = parseInt(req.query.offset) || 0;
    const status = req.query.status;

    const { DonationTransaction } = require('../server/models/Donation');
    
    let query = {};
    if (status) {
      query.status = status;
    }

    const donations = await DonationTransaction.find(query)
      .populate('userId', 'username email')
      .populate('packageId', 'name amount')
      .sort({ createdAt: -1 })
      .limit(limit)
      .skip(offset);

    const total = await DonationTransaction.countDocuments(query);

    res.json({
      success: true,
      data: donations,
      pagination: {
        total,
        limit,
        offset,
        hasMore: offset + donations.length < total
      }
    });
  } catch (error) {
    console.error('[Donations API] Error getting all donations:', error);
    res.status(500).json({
      success: false,
      message: 'Có lỗi khi tải danh sách donations'
    });
  }
});

module.exports = router;
