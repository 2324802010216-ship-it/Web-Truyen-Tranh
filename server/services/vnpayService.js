const crypto = require('crypto');
const querystring = require('querystring');
const moment = require('moment');

class VNPayService {
  constructor() {
    this.vnp_TmnCode = process.env.VNPAY_TMN_CODE || 'DEMO_TMN_CODE';
    this.vnp_HashSecret = process.env.VNPAY_HASH_SECRET || 'DEMO_HASH_SECRET';
    this.vnp_Url = process.env.VNPAY_URL || 'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html';
    this.vnp_ReturnUrl = process.env.VNPAY_RETURN_URL || 'http://localhost:3000/donation/vnpay/return';
    this.vnp_IpnUrl = process.env.VNPAY_IPN_URL || 'http://localhost:5000/api/donations/vnpay/ipn';
    this.vnp_Version = '2.1.0';
    this.vnp_Command = 'pay';
    this.vnp_CurrCode = 'VND';
  }

  // Tạo URL thanh toán VNPay
  createPaymentUrl(req, amount, orderInfo, orderType = 'other') {
    try {
      const date = new Date();
      const createDate = moment(date).format('YYYYMMDDHHmmss');
      const orderId = moment(date).format('DDHHmmss');

      const ipAddr = req.headers['x-forwarded-for'] ||
                     req.connection.remoteAddress ||
                     req.socket.remoteAddress ||
                     (req.connection.socket ? req.connection.socket.remoteAddress : null) ||
                     '127.0.0.1';

      const vnp_Params = {
        'vnp_Version': this.vnp_Version,
        'vnp_Command': this.vnp_Command,
        'vnp_TmnCode': this.vnp_TmnCode,
        'vnp_Locale': 'vn',
        'vnp_CurrCode': this.vnp_CurrCode,
        'vnp_TxnRef': orderId,
        'vnp_OrderInfo': orderInfo,
        'vnp_OrderType': orderType,
        'vnp_Amount': amount * 100, // VNPay yêu cầu amount * 100
        'vnp_ReturnUrl': this.vnp_ReturnUrl,
        'vnp_IpAddr': ipAddr,
        'vnp_CreateDate': createDate
      };

      // Sắp xếp tham số theo thứ tự alphabet
      const sortedParams = this.sortObject(vnp_Params);
      
      // Tạo query string
      const signData = querystring.stringify(sortedParams, { encode: false });
      
      // Tạo secure hash
      const hmac = crypto.createHmac('sha512', this.vnp_HashSecret);
      const signed = hmac.update(Buffer.from(signData, 'utf-8')).digest('hex');
      
      sortedParams['vnp_SecureHash'] = signed;
      
      const paymentUrl = this.vnp_Url + '?' + querystring.stringify(sortedParams, { encode: false });

      return {
        success: true,
        paymentUrl: paymentUrl,
        orderId: orderId,
        amount: amount,
        orderInfo: orderInfo
      };
    } catch (error) {
      console.error('[VNPay] Error creating payment URL:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  // Verify return response từ VNPay
  verifyReturnUrl(vnp_Params) {
    try {
      const secureHash = vnp_Params['vnp_SecureHash'];
      delete vnp_Params['vnp_SecureHash'];
      delete vnp_Params['vnp_SecureHashType'];

      const sortedParams = this.sortObject(vnp_Params);
      const signData = querystring.stringify(sortedParams, { encode: false });
      
      const hmac = crypto.createHmac('sha512', this.vnp_HashSecret);
      const signed = hmac.update(Buffer.from(signData, 'utf-8')).digest('hex');

      if (secureHash === signed) {
        return {
          success: true,
          isValid: true,
          orderId: vnp_Params['vnp_TxnRef'],
          amount: parseInt(vnp_Params['vnp_Amount']) / 100,
          orderInfo: vnp_Params['vnp_OrderInfo'],
          payDate: vnp_Params['vnp_PayDate'],
          transactionNo: vnp_Params['vnp_TransactionNo'],
          responseCode: vnp_Params['vnp_ResponseCode'],
          bankCode: vnp_Params['vnp_BankCode']
        };
      } else {
        return {
          success: false,
          isValid: false,
          error: 'Invalid secure hash'
        };
      }
    } catch (error) {
      console.error('[VNPay] Error verifying return URL:', error);
      return {
        success: false,
        isValid: false,
        error: error.message
      };
    }
  }

  // Verify IPN từ VNPay
  verifyIPN(vnp_Params) {
    try {
      const secureHash = vnp_Params['vnp_SecureHash'];
      const orderId = vnp_Params['vnp_TxnRef'];
      const rspCode = vnp_Params['vnp_ResponseCode'];

      delete vnp_Params['vnp_SecureHash'];
      delete vnp_Params['vnp_SecureHashType'];

      const sortedParams = this.sortObject(vnp_Params);
      const signData = querystring.stringify(sortedParams, { encode: false });
      
      const hmac = crypto.createHmac('sha512', this.vnp_HashSecret);
      const signed = hmac.update(Buffer.from(signData, 'utf-8')).digest('hex');

      if (secureHash === signed) {
        return {
          success: true,
          isValid: true,
          orderId: orderId,
          responseCode: rspCode,
          amount: parseInt(vnp_Params['vnp_Amount']) / 100,
          orderInfo: vnp_Params['vnp_OrderInfo'],
          payDate: vnp_Params['vnp_PayDate'],
          transactionNo: vnp_Params['vnp_TransactionNo'],
          bankCode: vnp_Params['vnp_BankCode']
        };
      } else {
        return {
          success: false,
          isValid: false,
          error: 'Invalid secure hash'
        };
      }
    } catch (error) {
      console.error('[VNPay] Error verifying IPN:', error);
      return {
        success: false,
        isValid: false,
        error: error.message
      };
    }
  }

  // Query transaction status từ VNPay
  async queryTransaction(orderId, transDate) {
    try {
      const date = new Date();
      const requestId = moment(date).format('HHmmss');
      const createDate = moment(date).format('YYYYMMDDHHmmss');

      const vnp_Params = {
        'vnp_Version': this.vnp_Version,
        'vnp_Command': 'querydr',
        'vnp_TmnCode': this.vnp_TmnCode,
        'vnp_TxnRef': orderId,
        'vnp_OrderInfo': `Kiem tra ket qua GD OrderId: ${orderId}`,
        'vnp_TransactionDate': transDate,
        'vnp_CreateDate': createDate,
        'vnp_IpAddr': '127.0.0.1',
        'vnp_RequestId': requestId
      };

      const sortedParams = this.sortObject(vnp_Params);
      const signData = querystring.stringify(sortedParams, { encode: false });
      
      const hmac = crypto.createHmac('sha512', this.vnp_HashSecret);
      const signed = hmac.update(Buffer.from(signData, 'utf-8')).digest('hex');
      
      sortedParams['vnp_SecureHash'] = signed;

      // Gửi request đến VNPay API
      const queryUrl = this.vnp_Api + '?' + querystring.stringify(sortedParams, { encode: false });
      
      // Note: Cần implement HTTP client để gọi API thực tế
      console.log('[VNPay] Query URL:', queryUrl);
      
      return {
        success: true,
        queryUrl: queryUrl
      };
    } catch (error) {
      console.error('[VNPay] Error querying transaction:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  // Refund transaction
  async refundTransaction(orderId, amount, transDate, user) {
    try {
      const date = new Date();
      const requestId = moment(date).format('HHmmss');
      const createDate = moment(date).format('YYYYMMDDHHmmss');

      const vnp_Params = {
        'vnp_Version': this.vnp_Version,
        'vnp_Command': 'refund',
        'vnp_TmnCode': this.vnp_TmnCode,
        'vnp_TransactionType': '02', // Refund toàn phần
        'vnp_TxnRef': orderId,
        'vnp_Amount': amount * 100,
        'vnp_OrderInfo': `Hoan tien GD OrderId: ${orderId}`,
        'vnp_TransactionNo': '', // Lấy từ response thanh toán gốc
        'vnp_TransactionDate': transDate,
        'vnp_CreateDate': createDate,
        'vnp_CreateBy': user || 'system',
        'vnp_IpAddr': '127.0.0.1',
        'vnp_RequestId': requestId
      };

      const sortedParams = this.sortObject(vnp_Params);
      const signData = querystring.stringify(sortedParams, { encode: false });
      
      const hmac = crypto.createHmac('sha512', this.vnp_HashSecret);
      const signed = hmac.update(Buffer.from(signData, 'utf-8')).digest('hex');
      
      sortedParams['vnp_SecureHash'] = signed;

      // Gửi request đến VNPay API
      const refundUrl = this.vnp_Api + '?' + querystring.stringify(sortedParams, { encode: false });
      
      console.log('[VNPay] Refund URL:', refundUrl);
      
      return {
        success: true,
        refundUrl: refundUrl,
        requestId: requestId
      };
    } catch (error) {
      console.error('[VNPay] Error refunding transaction:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  // Utility function để sort object
  sortObject(obj) {
    const sorted = {};
    const str = [];
    
    for (let key in obj) {
      if (obj.hasOwnProperty(key)) {
        str.push(encodeURIComponent(key));
      }
    }
    
    str.sort();
    
    for (let key = 0; key < str.length; key++) {
      sorted[str[key]] = encodeURIComponent(obj[str[key]]).replace(/%20/g, "+");
    }
    
    return sorted;
  }

  // Get response code message
  getResponseMessage(responseCode) {
    const responseCodes = {
      '00': 'Giao dịch thành công',
      '07': 'Trừ tiền thành công. Giao dịch bị nghi ngờ (liên quan tới lừa đảo, giao dịch bất thường).',
      '09': 'Giao dịch không thành công do: Thẻ/Tài khoản của khách hàng chưa đăng ký dịch vụ InternetBanking tại ngân hàng.',
      '10': 'Giao dịch không thành công do: Khách hàng xác thực thông tin thẻ/tài khoản không đúng quá 3 lần',
      '11': 'Giao dịch không thành công do: Đã hết hạn chờ thanh toán. Xin quý khách vui lòng thực hiện lại giao dịch.',
      '12': 'Giao dịch không thành công do: Thẻ/Tài khoản của khách hàng bị khóa.',
      '13': 'Giao dịch không thành công do Quý khách nhập sai mật khẩu xác thực giao dịch (OTP). Xin quý khách vui lòng thực hiện lại giao dịch.',
      '24': 'Giao dịch không thành công do: Khách hàng hủy giao dịch',
      '51': 'Giao dịch không thành công do: Tài khoản của quý khách không đủ số dư để thực hiện giao dịch.',
      '65': 'Giao dịch không thành công do: Tài khoản của Quý khách đã vượt quá hạn mức giao dịch trong ngày.',
      '75': 'Ngân hàng thanh toán đang bảo trì.',
      '79': 'Giao dịch không thành công do: KH nhập sai mật khẩu thanh toán quá số lần quy định. Xin quý khách vui lòng thực hiện lại giao dịch',
      '99': 'Các lỗi khác (lỗi còn lại, không có trong danh sách mã lỗi đã liệt kê)'
    };

    return responseCodes[responseCode] || 'Lỗi không xác định';
  }

  // Check if transaction is successful
  isTransactionSuccessful(responseCode) {
    return responseCode === '00';
  }
}

module.exports = VNPayService;



