const mongoose = require('mongoose');

// Donation Package Schema
const donationPackageSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  description: {
    type: String,
    required: true
  },
  amount: {
    type: Number,
    required: true,
    min: 10000 // Minimum 10,000 VND
  },
  currency: {
    type: String,
    default: 'VND',
    enum: ['VND', 'USD']
  },
  benefits: [{
    type: String,
    trim: true
  }],
  icon: {
    type: String,
    default: '💎'
  },
  color: {
    type: String,
    default: '#3B82F6'
  },
  isActive: {
    type: Boolean,
    default: true
  },
  sortOrder: {
    type: Number,
    default: 0
  }
}, {
  timestamps: true
});

// Donation Transaction Schema
const donationTransactionSchema = new mongoose.Schema({
  transactionId: {
    type: String,
    required: true,
    unique: true
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  packageId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'DonationPackage',
    required: true
  },
  amount: {
    type: Number,
    required: true,
    min: 0
  },
  currency: {
    type: String,
    default: 'VND',
    enum: ['VND', 'USD']
  },
  paymentMethod: {
    type: String,
    required: true,
    enum: ['VNPAY', 'MOMO', 'BANK_TRANSFER', 'CRYPTO']
  },
  paymentGateway: {
    type: String,
    required: true
  },
  gatewayTransactionId: {
    type: String,
    required: true
  },
  status: {
    type: String,
    required: true,
    enum: ['PENDING', 'PROCESSING', 'SUCCESS', 'FAILED', 'CANCELLED', 'REFUNDED'],
    default: 'PENDING'
  },
  paymentUrl: {
    type: String // URL to redirect user for payment
  },
  paymentData: {
    type: mongoose.Schema.Types.Mixed // Store gateway-specific data
  },
  donorInfo: {
    name: {
      type: String,
      trim: true
    },
    email: {
      type: String,
      trim: true
    },
    phone: {
      type: String,
      trim: true
    },
    isAnonymous: {
      type: Boolean,
      default: false
    }
  },
  message: {
    type: String,
    maxlength: 500,
    trim: true
  },
  isPublic: {
    type: Boolean,
    default: true
  },
  completedAt: {
    type: Date
  },
  failedAt: {
    type: Date
  },
  refundedAt: {
    type: Date
  },
  refundReason: {
    type: String,
    trim: true
  }
}, {
  timestamps: true
});

// Donor Benefits Schema
const donorBenefitSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  totalDonated: {
    type: Number,
    default: 0,
    min: 0
  },
  donationCount: {
    type: Number,
    default: 0,
    min: 0
  },
  currentTier: {
    type: String,
    enum: ['BRONZE', 'SILVER', 'GOLD', 'PLATINUM', 'DIAMOND'],
    default: 'BRONZE'
  },
  benefits: [{
    type: String,
    trim: true
  }],
  specialBadge: {
    type: String,
    trim: true
  },
  adFree: {
    type: Boolean,
    default: false
  },
  adFreeUntil: {
    type: Date
  },
  prioritySupport: {
    type: Boolean,
    default: false
  },
  earlyAccess: {
    type: Boolean,
    default: false
  },
  customAvatar: {
    type: Boolean,
    default: false
  },
  lastDonationAt: {
    type: Date
  },
  firstDonationAt: {
    type: Date
  }
}, {
  timestamps: true
});

// Donation Campaign Schema (for special campaigns)
const donationCampaignSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true
  },
  description: {
    type: String,
    required: true
  },
  targetAmount: {
    type: Number,
    required: true,
    min: 0
  },
  currentAmount: {
    type: Number,
    default: 0,
    min: 0
  },
  currency: {
    type: String,
    default: 'VND',
    enum: ['VND', 'USD']
  },
  startDate: {
    type: Date,
    required: true
  },
  endDate: {
    type: Date,
    required: true
  },
  isActive: {
    type: Boolean,
    default: true
  },
  image: {
    type: String,
    trim: true
  },
  rewards: [{
    amount: {
      type: Number,
      required: true
    },
    title: {
      type: String,
      required: true
    },
    description: String
  }],
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  }
}, {
  timestamps: true
});

// Add indexes for better performance
donationTransactionSchema.index({ userId: 1, status: 1 });
donationTransactionSchema.index({ transactionId: 1 });
donationTransactionSchema.index({ gatewayTransactionId: 1 });
donationTransactionSchema.index({ createdAt: -1 });

donorBenefitSchema.index({ userId: 1 }, { unique: true });
donorBenefitSchema.index({ totalDonated: -1 });
donorBenefitSchema.index({ currentTier: 1 });

donationCampaignSchema.index({ isActive: 1, startDate: 1, endDate: 1 });

// Methods for DonationTransaction
donationTransactionSchema.methods.markAsSuccess = function() {
  this.status = 'SUCCESS';
  this.completedAt = new Date();
  return this.save();
};

donationTransactionSchema.methods.markAsFailed = function(reason) {
  this.status = 'FAILED';
  this.failedAt = new Date();
  if (reason) {
    this.refundReason = reason;
  }
  return this.save();
};

// Methods for DonorBenefit
donorBenefitSchema.methods.addDonation = function(amount) {
  this.totalDonated += amount;
  this.donationCount += 1;
  this.lastDonationAt = new Date();
  
  if (!this.firstDonationAt) {
    this.firstDonationAt = new Date();
  }
  
  // Update tier based on total donated
  this.updateTier();
  
  return this.save();
};

donorBenefitSchema.methods.updateTier = function() {
  const amount = this.totalDonated;
  
  if (amount >= 10000000) { // 10M VND
    this.currentTier = 'DIAMOND';
    this.benefits = [
      'Ad-free browsing',
      'Priority customer support',
      'Early access to new features',
      'Custom avatar frames',
      'Special diamond badge',
      'VIP Discord channel access'
    ];
    this.adFree = true;
    this.prioritySupport = true;
    this.earlyAccess = true;
    this.customAvatar = true;
  } else if (amount >= 5000000) { // 5M VND
    this.currentTier = 'PLATINUM';
    this.benefits = [
      'Ad-free browsing',
      'Priority customer support',
      'Early access to new features',
      'Custom avatar frames',
      'Special platinum badge'
    ];
    this.adFree = true;
    this.prioritySupport = true;
    this.earlyAccess = true;
    this.customAvatar = true;
  } else if (amount >= 1000000) { // 1M VND
    this.currentTier = 'GOLD';
    this.benefits = [
      'Ad-free browsing',
      'Priority customer support',
      'Early access to new features',
      'Special gold badge'
    ];
    this.adFree = true;
    this.prioritySupport = true;
    this.earlyAccess = true;
  } else if (amount >= 500000) { // 500K VND
    this.currentTier = 'SILVER';
    this.benefits = [
      'Ad-free browsing',
      'Priority customer support',
      'Special silver badge'
    ];
    this.adFree = true;
    this.prioritySupport = true;
  } else if (amount >= 100000) { // 100K VND
    this.currentTier = 'BRONZE';
    this.benefits = [
      'Ad-free browsing for 30 days',
      'Special bronze badge'
    ];
    this.adFree = true;
    this.adFreeUntil = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // 30 days
  }
};

// Create models
const DonationPackage = mongoose.model('DonationPackage', donationPackageSchema);
const DonationTransaction = mongoose.model('DonationTransaction', donationTransactionSchema);
const DonorBenefit = mongoose.model('DonorBenefit', donorBenefitSchema);
const DonationCampaign = mongoose.model('DonationCampaign', donationCampaignSchema);

module.exports = {
  DonationPackage,
  DonationTransaction,
  DonorBenefit,
  DonationCampaign
};



