const { DonationPackage, DonationTransaction, DonorBenefit, DonationCampaign } = require('../models/Donation');
const VNPayService = require('./vnpayService');
const MoMoService = require('./momoService');
const moment = require('moment');

class DonationService {
  constructor() {
    this.vnpayService = new VNPayService();
    this.momoService = new MoMoService();
  }

  // Initialize default donation packages
  async initializeDefaultPackages() {
    try {
      const existingPackages = await DonationPackage.find();
      if (existingPackages.length > 0) {
        console.log('[Donation] Default packages already exist');
        return;
      }

      const defaultPackages = [
        {
          name: 'Ủng hộ nhỏ',
          description: 'Một ly cà phê cho dev',
          amount: 50000,
          benefits: [
            'Ad-free reading for 7 days',
            'Special bronze badge',
            'Thanks message'
          ],
          icon: '☕',
          color: '#8B5CF6',
          sortOrder: 1
        },
        {
          name: 'Supporter',
          description: 'Ủng hộ hoạt động website',
          amount: 100000,
          benefits: [
            'Ad-free reading for 30 days',
            'Special bronze badge',
            'Priority support',
            'Early access to new features'
          ],
          icon: '💖',
          color: '#10B981',
          sortOrder: 2
        },
        {
          name: 'VIP Bronze',
          description: 'Trở thành VIP Bronze',
          amount: 200000,
          benefits: [
            'Ad-free reading for 60 days',
            'Bronze VIP badge',
            'Priority support',
            'Early access to new features',
            'Download stories for offline reading'
          ],
          icon: '🥉',
          color: '#CD7F32',
          sortOrder: 3
        },
        {
          name: 'VIP Silver',
          description: 'Trở thành VIP Silver',
          amount: 500000,
          benefits: [
            'Ad-free reading for 180 days',
            'Silver VIP badge',
            'Priority support',
            'Early access to new features',
            'Download stories for offline reading',
            'Custom avatar frames'
          ],
          icon: '🥈',
          color: '#C0C0C0',
          sortOrder: 4
        },
        {
          name: 'VIP Gold',
          description: 'Trở thành VIP Gold',
          amount: 1000000,
          benefits: [
            'Ad-free reading for 1 year',
            'Gold VIP badge',
            'Priority support',
            'Early access to new features',
            'Download stories for offline reading',
            'Custom avatar frames',
            'VIP Discord channel access'
          ],
          icon: '🥇',
          color: '#FFD700',
          sortOrder: 5
        },
        {
          name: 'VIP Platinum',
          description: 'Trở thành VIP Platinum',
          amount: 2000000,
          benefits: [
            'Lifetime ad-free reading',
            'Platinum VIP badge',
            'Priority support',
            'Early access to new features',
            'Download stories for offline reading',
            'Custom avatar frames',
            'VIP Discord channel access',
            'Request new manga'
          ],
          icon: '💎',
          color: '#E5E4E2',
          sortOrder: 6
        }
      ];

      await DonationPackage.insertMany(defaultPackages);
      console.log('[Donation] Default packages created successfully');
    } catch (error) {
      console.error('[Donation] Error initializing default packages:', error);
    }
  }

  // Get all active donation packages
  async getDonationPackages() {
    try {
      const packages = await DonationPackage.find({ isActive: true })
        .sort({ sortOrder: 1, amount: 1 });
      return packages;
    } catch (error) {
      console.error('[Donation] Error getting donation packages:', error);
      throw error;
    }
  }

  // Create donation transaction
  async createDonation(userId, packageId, donorInfo, paymentMethod, message = '') {
    try {
      const donationPackage = await DonationPackage.findById(packageId);
      if (!donationPackage || !donationPackage.isActive) {
        throw new Error('Donation package not found or inactive');
      }

      const transactionId = this.generateTransactionId();
      
      const donation = new DonationTransaction({
        transactionId,
        userId,
        packageId,
        amount: donationPackage.amount,
        currency: donationPackage.currency,
        paymentMethod,
        paymentGateway: paymentMethod,
        gatewayTransactionId: transactionId,
        donorInfo,
        message,
        status: 'PENDING'
      });

      await donation.save();

      console.log('[Donation] Created donation transaction:', {
        transactionId,
        userId,
        amount: donationPackage.amount,
        paymentMethod
      });

      return donation;
    } catch (error) {
      console.error('[Donation] Error creating donation:', error);
      throw error;
    }
  }

  // Create VNPay payment URL
  async createVNPayPayment(req, donationId) {
    try {
      const donation = await DonationTransaction.findById(donationId)
        .populate('packageId');
      
      if (!donation) {
        throw new Error('Donation not found');
      }

      const orderInfo = `Donation: ${donation.packageId.name} - ${donation.transactionId}`;
      
      const result = this.vnpayService.createPaymentUrl(
        req,
        donation.amount,
        orderInfo,
        'donation'
      );

      if (result.success) {
        donation.paymentUrl = result.paymentUrl;
        donation.paymentData = {
          vnpayOrderId: result.orderId,
          orderInfo: result.orderInfo
        };
        await donation.save();

        return {
          success: true,
          paymentUrl: result.paymentUrl,
          orderId: result.orderId
        };
      } else {
        throw new Error(result.error);
      }
    } catch (error) {
      console.error('[Donation] Error creating VNPay payment:', error);
      throw error;
    }
  }

  // Create MoMo payment URL
  async createMoMoPayment(donationId) {
    try {
      const donation = await DonationTransaction.findById(donationId)
        .populate('packageId');
      
      if (!donation) {
        throw new Error('Donation not found');
      }

      const orderInfo = `Donation: ${donation.packageId.name}`;
      const orderId = donation.transactionId;
      
      const result = await this.momoService.createPayment(
        donation.amount,
        orderInfo,
        orderId
      );

      if (result.success) {
        donation.paymentUrl = result.payUrl;
        donation.paymentData = {
          momoOrderId: result.orderId,
          requestId: result.requestId,
          qrCodeUrl: result.qrCodeUrl,
          deeplink: result.deeplink
        };
        await donation.save();

        return {
          success: true,
          paymentUrl: result.payUrl,
          qrCodeUrl: result.qrCodeUrl,
          deeplink: result.deeplink
        };
      } else {
        throw new Error(result.error);
      }
    } catch (error) {
      console.error('[Donation] Error creating MoMo payment:', error);
      throw error;
    }
  }

  // Process VNPay return
  async processVNPayReturn(vnpParams) {
    try {
      const result = this.vnpayService.verifyReturnUrl(vnpParams);
      
      if (!result.success || !result.isValid) {
        throw new Error('Invalid VNPay response');
      }

      const donation = await DonationTransaction.findOne({
        'paymentData.vnpayOrderId': result.orderId
      });

      if (!donation) {
        throw new Error('Donation not found');
      }

      if (this.vnpayService.isTransactionSuccessful(result.responseCode)) {
        await this.completeDonation(donation._id, {
          gatewayTransactionId: result.transactionNo,
          paymentData: result
        });

        return {
          success: true,
          status: 'SUCCESS',
          donation
        };
      } else {
        await this.failDonation(donation._id, result.responseCode);
        
        return {
          success: false,
          status: 'FAILED',
          error: this.vnpayService.getResponseMessage(result.responseCode),
          donation
        };
      }
    } catch (error) {
      console.error('[Donation] Error processing VNPay return:', error);
      throw error;
    }
  }

  // Process MoMo return
  async processMoMoReturn(momoData) {
    try {
      const result = this.momoService.verifyReturn(momoData);
      
      if (!result.success || !result.isValid) {
        throw new Error('Invalid MoMo response');
      }

      const donation = await DonationTransaction.findOne({
        transactionId: result.orderId
      });

      if (!donation) {
        throw new Error('Donation not found');
      }

      if (this.momoService.isTransactionSuccessful(result.resultCode)) {
        await this.completeDonation(donation._id, {
          gatewayTransactionId: result.transId,
          paymentData: result
        });

        return {
          success: true,
          status: 'SUCCESS',
          donation
        };
      } else {
        await this.failDonation(donation._id, result.resultCode);
        
        return {
          success: false,
          status: 'FAILED',
          error: this.momoService.getResultMessage(result.resultCode),
          donation
        };
      }
    } catch (error) {
      console.error('[Donation] Error processing MoMo return:', error);
      throw error;
    }
  }

  // Complete donation
  async completeDonation(donationId, paymentData) {
    try {
      const donation = await DonationTransaction.findById(donationId);
      if (!donation) {
        throw new Error('Donation not found');
      }

      donation.status = 'SUCCESS';
      donation.completedAt = new Date();
      donation.gatewayTransactionId = paymentData.gatewayTransactionId;
      donation.paymentData = { ...donation.paymentData, ...paymentData.paymentData };
      
      await donation.save();

      // Update donor benefits
      await this.updateDonorBenefits(donation.userId, donation.amount);

      console.log('[Donation] Completed donation:', {
        donationId,
        userId: donation.userId,
        amount: donation.amount
      });

      return donation;
    } catch (error) {
      console.error('[Donation] Error completing donation:', error);
      throw error;
    }
  }

  // Fail donation
  async failDonation(donationId, reason) {
    try {
      const donation = await DonationTransaction.findById(donationId);
      if (!donation) {
        throw new Error('Donation not found');
      }

      donation.status = 'FAILED';
      donation.failedAt = new Date();
      donation.refundReason = reason;
      
      await donation.save();

      return donation;
    } catch (error) {
      console.error('[Donation] Error failing donation:', error);
      throw error;
    }
  }

  // Update donor benefits
  async updateDonorBenefits(userId, amount) {
    try {
      let donorBenefit = await DonorBenefit.findOne({ userId });
      
      if (!donorBenefit) {
        donorBenefit = new DonorBenefit({ userId });
      }

      await donorBenefit.addDonation(amount);

      console.log('[Donation] Updated donor benefits:', {
        userId,
        totalDonated: donorBenefit.totalDonated,
        currentTier: donorBenefit.currentTier
      });

      return donorBenefit;
    } catch (error) {
      console.error('[Donation] Error updating donor benefits:', error);
      throw error;
    }
  }

  // Get user donations
  async getUserDonations(userId, limit = 20, offset = 0) {
    try {
      const donations = await DonationTransaction.find({ userId })
        .populate('packageId')
        .sort({ createdAt: -1 })
        .limit(limit)
        .skip(offset);

      const total = await DonationTransaction.countDocuments({ userId });

      return {
        donations,
        total,
        hasMore: offset + donations.length < total
      };
    } catch (error) {
      console.error('[Donation] Error getting user donations:', error);
      throw error;
    }
  }

  // Get donor benefits
  async getDonorBenefits(userId) {
    try {
      const benefits = await DonorBenefit.findOne({ userId });
      return benefits;
    } catch (error) {
      console.error('[Donation] Error getting donor benefits:', error);
      throw error;
    }
  }

  // Get donation statistics
  async getDonationStats() {
    try {
      const stats = await DonationTransaction.aggregate([
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
            totalAmount: { $sum: '$amount' }
          }
        }
      ]);

      const totalDonors = await DonationTransaction.distinct('userId', { status: 'SUCCESS' });
      const thisMonthStart = moment().startOf('month').toDate();
      
      const thisMonthStats = await DonationTransaction.aggregate([
        {
          $match: {
            status: 'SUCCESS',
            completedAt: { $gte: thisMonthStart }
          }
        },
        {
          $group: {
            _id: null,
            count: { $sum: 1 },
            totalAmount: { $sum: '$amount' }
          }
        }
      ]);

      return {
        overall: stats,
        totalDonors: totalDonors.length,
        thisMonth: thisMonthStats[0] || { count: 0, totalAmount: 0 }
      };
    } catch (error) {
      console.error('[Donation] Error getting donation stats:', error);
      throw error;
    }
  }

  // Generate transaction ID
  generateTransactionId() {
    const timestamp = Date.now().toString();
    const random = Math.random().toString(36).substring(2, 8);
    return `DON_${timestamp}_${random}`.toUpperCase();
  }

  // Get top donors
  async getTopDonors(limit = 10) {
    try {
      const topDonors = await DonorBenefit.find()
        .populate('userId', 'username avatar')
        .sort({ totalDonated: -1 })
        .limit(limit);

      return topDonors.filter(donor => donor.userId); // Filter out deleted users
    } catch (error) {
      console.error('[Donation] Error getting top donors:', error);
      throw error;
    }
  }

  // Get recent donations (public)
  async getRecentDonations(limit = 20) {
    try {
      const donations = await DonationTransaction.find({
        status: 'SUCCESS',
        isPublic: true
      })
        .populate('userId', 'username avatar')
        .populate('packageId', 'name icon color')
        .sort({ completedAt: -1 })
        .limit(limit)
        .select('donorInfo message amount completedAt userId packageId');

      return donations;
    } catch (error) {
      console.error('[Donation] Error getting recent donations:', error);
      throw error;
    }
  }
}

module.exports = DonationService;



