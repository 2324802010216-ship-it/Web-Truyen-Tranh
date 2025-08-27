const crypto = require('crypto');
const axios = require('axios');

class MoMoService {
  constructor() {
    this.partnerCode = process.env.MOMO_PARTNER_CODE || 'MOMO_DEMO';
    this.accessKey = process.env.MOMO_ACCESS_KEY || 'DEMO_ACCESS_KEY';
    this.secretKey = process.env.MOMO_SECRET_KEY || 'DEMO_SECRET_KEY';
    this.endpoint = process.env.MOMO_ENDPOINT || 'https://test-payment.momo.vn/v2/gateway/api/create';
    this.redirectUrl = process.env.MOMO_REDIRECT_URL || 'http://localhost:3000/donation/momo/return';
    this.ipnUrl = process.env.MOMO_IPN_URL || 'http://localhost:5000/api/donations/momo/ipn';
    this.requestType = 'payWithATM';
    this.extraData = '';
    this.autoCapture = true;
    this.lang = 'vi';
  }

  // Tạo chữ ký HMAC SHA256
  createSignature(rawData) {
    const hmac = crypto.createHmac('sha256', this.secretKey);
    return hmac.update(rawData).digest('hex');
  }

  // Tạo request thanh toán MoMo
  async createPayment(amount, orderInfo, orderId, extraData = '') {
    try {
      const requestId = orderId;
      
      const rawSignature = `accessKey=${this.accessKey}&amount=${amount}&extraData=${extraData}&ipnUrl=${this.ipnUrl}&orderId=${orderId}&orderInfo=${orderInfo}&partnerCode=${this.partnerCode}&redirectUrl=${this.redirectUrl}&requestId=${requestId}&requestType=${this.requestType}`;
      
      const signature = this.createSignature(rawSignature);

      const requestBody = {
        partnerCode: this.partnerCode,
        accessKey: this.accessKey,
        requestId: requestId,
        amount: amount,
        orderId: orderId,
        orderInfo: orderInfo,
        redirectUrl: this.redirectUrl,
        ipnUrl: this.ipnUrl,
        extraData: extraData,
        requestType: this.requestType,
        signature: signature,
        lang: this.lang
      };

      console.log('[MoMo] Creating payment request:', {
        orderId,
        amount,
        orderInfo
      });

      const response = await axios.post(this.endpoint, requestBody, {
        headers: {
          'Content-Type': 'application/json'
        },
        timeout: 30000
      });

      if (response.data && response.data.resultCode === 0) {
        return {
          success: true,
          payUrl: response.data.payUrl,
          deeplink: response.data.deeplink,
          qrCodeUrl: response.data.qrCodeUrl,
          orderId: orderId,
          requestId: requestId,
          amount: amount,
          orderInfo: orderInfo,
          signature: signature
        };
      } else {
        return {
          success: false,
          error: response.data.message || 'Payment creation failed',
          resultCode: response.data.resultCode
        };
      }
    } catch (error) {
      console.error('[MoMo] Error creating payment:', error.message);
      return {
        success: false,
        error: error.message
      };
    }
  }

  // Verify IPN từ MoMo
  verifyIPN(data) {
    try {
      const {
        partnerCode,
        orderId,
        requestId,
        amount,
        orderInfo,
        orderType,
        transId,
        resultCode,
        message,
        payType,
        responseTime,
        extraData,
        signature
      } = data;

      const rawSignature = `accessKey=${this.accessKey}&amount=${amount}&extraData=${extraData}&message=${message}&orderId=${orderId}&orderInfo=${orderInfo}&orderType=${orderType}&partnerCode=${partnerCode}&payType=${payType}&requestId=${requestId}&responseTime=${responseTime}&resultCode=${resultCode}&transId=${transId}`;
      
      const expectedSignature = this.createSignature(rawSignature);

      if (signature === expectedSignature) {
        return {
          success: true,
          isValid: true,
          orderId: orderId,
          transId: transId,
          amount: amount,
          resultCode: resultCode,
          message: message,
          payType: payType,
          responseTime: responseTime,
          orderInfo: orderInfo
        };
      } else {
        return {
          success: false,
          isValid: false,
          error: 'Invalid signature'
        };
      }
    } catch (error) {
      console.error('[MoMo] Error verifying IPN:', error);
      return {
        success: false,
        isValid: false,
        error: error.message
      };
    }
  }

  // Verify return response từ MoMo
  verifyReturn(data) {
    try {
      const {
        partnerCode,
        orderId,
        requestId,
        amount,
        orderInfo,
        orderType,
        transId,
        resultCode,
        message,
        payType,
        responseTime,
        extraData,
        signature
      } = data;

      const rawSignature = `accessKey=${this.accessKey}&amount=${amount}&extraData=${extraData}&message=${message}&orderId=${orderId}&orderInfo=${orderInfo}&orderType=${orderType}&partnerCode=${partnerCode}&payType=${payType}&requestId=${requestId}&responseTime=${responseTime}&resultCode=${resultCode}&transId=${transId}`;
      
      const expectedSignature = this.createSignature(rawSignature);

      if (signature === expectedSignature) {
        return {
          success: true,
          isValid: true,
          orderId: orderId,
          transId: transId,
          amount: amount,
          resultCode: resultCode,
          message: message,
          payType: payType,
          responseTime: responseTime,
          orderInfo: orderInfo
        };
      } else {
        return {
          success: false,
          isValid: false,
          error: 'Invalid signature'
        };
      }
    } catch (error) {
      console.error('[MoMo] Error verifying return:', error);
      return {
        success: false,
        isValid: false,
        error: error.message
      };
    }
  }

  // Query transaction status từ MoMo
  async queryTransaction(orderId, requestId) {
    try {
      const endpoint = process.env.MOMO_QUERY_ENDPOINT || 'https://test-payment.momo.vn/v2/gateway/api/query';
      
      const rawSignature = `accessKey=${this.accessKey}&orderId=${orderId}&partnerCode=${this.partnerCode}&requestId=${requestId}`;
      const signature = this.createSignature(rawSignature);

      const requestBody = {
        partnerCode: this.partnerCode,
        accessKey: this.accessKey,
        requestId: requestId,
        orderId: orderId,
        signature: signature,
        lang: this.lang
      };

      const response = await axios.post(endpoint, requestBody, {
        headers: {
          'Content-Type': 'application/json'
        },
        timeout: 30000
      });

      if (response.data) {
        return {
          success: true,
          resultCode: response.data.resultCode,
          message: response.data.message,
          orderId: response.data.orderId,
          amount: response.data.amount,
          transId: response.data.transId,
          payType: response.data.payType,
          responseTime: response.data.responseTime
        };
      } else {
        return {
          success: false,
          error: 'Query failed'
        };
      }
    } catch (error) {
      console.error('[MoMo] Error querying transaction:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  // Refund transaction
  async refundTransaction(orderId, requestId, amount, transId) {
    try {
      const endpoint = process.env.MOMO_REFUND_ENDPOINT || 'https://test-payment.momo.vn/v2/gateway/api/refund';
      
      const refundRequestId = `${requestId}_refund_${Date.now()}`;
      
      const rawSignature = `accessKey=${this.accessKey}&amount=${amount}&description=Refund for order ${orderId}&orderId=${orderId}&partnerCode=${this.partnerCode}&requestId=${refundRequestId}&transId=${transId}`;
      const signature = this.createSignature(rawSignature);

      const requestBody = {
        partnerCode: this.partnerCode,
        accessKey: this.accessKey,
        requestId: refundRequestId,
        orderId: orderId,
        amount: amount,
        transId: transId,
        description: `Refund for order ${orderId}`,
        signature: signature,
        lang: this.lang
      };

      const response = await axios.post(endpoint, requestBody, {
        headers: {
          'Content-Type': 'application/json'
        },
        timeout: 30000
      });

      if (response.data && response.data.resultCode === 0) {
        return {
          success: true,
          refundTransId: response.data.refundTrans,
          resultCode: response.data.resultCode,
          message: response.data.message,
          amount: response.data.amount
        };
      } else {
        return {
          success: false,
          error: response.data.message || 'Refund failed',
          resultCode: response.data.resultCode
        };
      }
    } catch (error) {
      console.error('[MoMo] Error refunding transaction:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  // Get result code message
  getResultMessage(resultCode) {
    const resultCodes = {
      0: 'Thành công',
      9000: 'Giao dịch được xác nhận thành công',
      8000: 'Giao dịch đang được xử lý',
      7000: 'Giao dịch bị từ chối bởi MoMo',
      6000: 'Giao dịch bị từ chối bởi ngân hàng',
      5000: 'Giao dịch bị hủy',
      4000: 'Giao dịch bị hết hạn',
      3000: 'Giao dịch bị từ chối',
      2000: 'Giao dịch thất bại',
      1000: 'Giao dịch chờ xác nhận từ người dùng (OTP)',
      10: 'Hệ thống đang bảo trì',
      11: 'Token hết hạn',
      12: 'MCC không được hỗ trợ',
      13: 'Thông tin tài khoản không chính xác',
      20: 'Số tiền không hợp lệ',
      21: 'Số tiền giao dịch tối thiểu là 1,000 VND',
      22: 'Số tiền giao dịch tối đa là 50,000,000 VND',
      40: 'RequestId trung lặp',
      41: 'OrderId trung lặp',
      42: 'OrderId không hợp lệ hoặc không tồn tại',
      43: 'Dữ liệu yêu cầu không hợp lệ (JSON)',
      44: 'Chữ ký không hợp lệ',
      45: 'IP được cấp phép',
      46: 'Webhook URL không hợp lệ',
      47: 'Đã vượt quá thời gian timeout',
      48: 'Giao dịch không tồn tại',
      49: 'Giao dịch đã được hoàn tiền',
      50: 'Không thể hoàn tiền giao dịch này',
      99: 'Lỗi không xác định'
    };

    return resultCodes[resultCode] || 'Lỗi không xác định';
  }

  // Check if transaction is successful
  isTransactionSuccessful(resultCode) {
    return resultCode === 0 || resultCode === 9000;
  }

  // Generate QR Code for payment
  generateQRCode(payUrl) {
    // Return QR code data URL or use external QR service
    return `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(payUrl)}`;
  }
}

module.exports = MoMoService;



