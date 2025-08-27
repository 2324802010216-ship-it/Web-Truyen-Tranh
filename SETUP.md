# Hướng dẫn cài đặt và chạy Website Đọc Truyện

## 📋 Bước 1: Chuẩn bị môi trường

### Yêu cầu hệ thống:
- **Node.js**: Phiên bản 16.0.0 trở lên
- **MongoDB**: Phiên bản 4.4 trở lên
- **npm**: Phiên bản 7.0.0 trở lên

### Kiểm tra phiên bản:
```bash
node --version
npm --version
mongo --version
```

## 📦 Bước 2: Cài đặt MongoDB

### Windows:
1. Tải MongoDB Community Server từ: https://www.mongodb.com/try/download/community
2. Cài đặt theo hướng dẫn
3. Khởi động MongoDB Service

### macOS:
```bash
# Sử dụng Homebrew
brew tap mongodb/brew
brew install mongodb-community
brew services start mongodb/brew/mongodb-community
```

### Ubuntu/Linux:
```bash
# Import public key
wget -qO - https://www.mongodb.org/static/pgp/server-4.4.asc | sudo apt-key add -

# Create list file
echo "deb [ arch=amd64,arm64 ] https://repo.mongodb.org/apt/ubuntu focal/mongodb-org/4.4 multiverse" | sudo tee /etc/apt/sources.list.d/mongodb-org-4.4.list

# Update package database
sudo apt-get update

# Install MongoDB
sudo apt-get install -y mongodb-org

# Start MongoDB
sudo systemctl start mongod
```

## 🛠️ Bước 3: Cài đặt dự án

### 1. Clone hoặc copy source code
```bash
# Nếu bạn có Git repository
git clone <repository-url>
cd truyen-tranh-website

# Hoặc giải nén file zip vào thư mục
```

### 2. Cài đặt dependencies cho Backend
```bash
# Trong thư mục gốc của dự án
npm install
```

### 3. Cài đặt dependencies cho Frontend
```bash
cd client
npm install
cd ..
```

## ⚙️ Bước 4: Cấu hình

### 1. Tạo file cấu hình môi trường
Tạo file `.env` trong thư mục gốc với nội dung:
```env
PORT=5000
MONGODB_URI=mongodb://localhost:27017/truyen-tranh
JWT_SECRET=your_very_long_and_secure_jwt_secret_key_here_at_least_32_characters
NODE_ENV=development
```

**Lưu ý**: Thay đổi `JWT_SECRET` thành một chuỗi dài và bảo mật.

### 2. Tạo file cấu hình cho Frontend (tùy chọn)
Tạo file `client/.env` với nội dung:
```env
REACT_APP_API_URL=http://localhost:5000/api
```

## 🚀 Bước 5: Chạy ứng dụng

### Phương pháp 1: Chạy cả Backend và Frontend cùng lúc (Khuyên dùng)
```bash
# Trong thư mục gốc
npm run dev
```

### Phương pháp 2: Chạy riêng lẻ

#### Terminal 1 - Backend:
```bash
# Trong thư mục gốc
npm run server
```

#### Terminal 2 - Frontend:
```bash
# Trong thư mục gốc
npm run client
```

## 🌐 Bước 6: Truy cập website

Sau khi chạy thành công:
- **Frontend**: http://localhost:3000
- **Backend API**: http://localhost:5000

## 👤 Bước 7: Tạo tài khoản Admin đầu tiên

### Cách 1: Thông qua giao diện web
1. Truy cập http://localhost:3000/register
2. Đăng ký tài khoản bình thường
3. Vào MongoDB và cập nhật role thành 'admin'

### Cách 2: Thông qua MongoDB Shell
```javascript
// Kết nối MongoDB
mongo

// Chuyển sang database
use truyen-tranh

// Tạo user admin
db.users.insertOne({
  username: "admin",
  email: "admin@truyenvui.com",
  password: "$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi", // password123
  role: "admin",
  avatar: "https://via.placeholder.com/150",
  bookmarks: [],
  readingHistory: [],
  preferences: {
    fontSize: "medium",
    fontFamily: "system",
    theme: "light"
  },
  createdAt: new Date(),
  updatedAt: new Date()
})
```

**Login**: admin@truyenvui.com / password123

## 📚 Bước 8: Thêm dữ liệu mẫu

### Thêm truyện mẫu:
```javascript
// Trong MongoDB shell
use truyen-tranh

// Thêm một truyện mẫu
db.stories.insertOne({
  title: "Truyện Tranh Mẫu",
  author: "Tác giả mẫu",
  description: "Đây là một truyện tranh mẫu để test website.",
  cover: "https://via.placeholder.com/300x400",
  genres: ["Hành động", "Phiêu lưu"],
  status: "Đang tiến hành",
  views: 1000,
  likes: 50,
  rating: { average: 4.5, count: 10 },
  tags: ["hot", "new"],
  alternativeNames: [],
  language: "Tiếng Việt",
  isAdult: false,
  createdBy: ObjectId("USER_ID_HERE"), // Thay bằng ID của admin user
  lastUpdated: new Date(),
  createdAt: new Date(),
  updatedAt: new Date()
})
```

## 🔧 Troubleshooting (Khắc phục sự cố)

### Lỗi thường gặp:

#### 1. MongoDB connection error
```
Error: MongooseServerSelectionError
```
**Giải pháp**:
- Kiểm tra MongoDB đang chạy: `mongod --version`
- Restart MongoDB service
- Kiểm tra MONGODB_URI trong file .env

#### 2. Port already in use
```
Error: listen EADDRINUSE :::5000
```
**Giải pháp**:
- Thay đổi PORT trong file .env
- Hoặc kill process đang sử dụng port: 
  ```bash
  # Windows
  netstat -ano | findstr :5000
  taskkill /PID <PID> /F
  
  # macOS/Linux
  lsof -ti:5000 | xargs kill -9
  ```

#### 3. Frontend không kết nối được Backend
**Giải pháp**:
- Kiểm tra Backend đang chạy trên port 5000
- Kiểm tra REACT_APP_API_URL trong client/.env
- Tắt proxy/VPN nếu có

#### 4. Dependencies installation failed
**Giải pháp**:
```bash
# Xóa node_modules và reinstall
rm -rf node_modules
rm package-lock.json
npm install

# Làm tương tự cho client
cd client
rm -rf node_modules
rm package-lock.json
npm install
```

## 📝 Các lệnh hữu ích

### Development:
```bash
npm run dev          # Chạy cả backend và frontend
npm run server       # Chỉ chạy backend
npm run client       # Chỉ chạy frontend
```

### Production:
```bash
npm run build        # Build frontend
npm start            # Chạy production server
```

### Database:
```bash
mongo                # Kết nối MongoDB shell
mongod               # Khởi động MongoDB daemon
```

## 🎯 Bước tiếp theo

Sau khi setup thành công:
1. Tạo tài khoản admin
2. Thêm một vài truyện mẫu
3. Test các tính năng cơ bản
4. Tùy chỉnh cấu hình theo nhu cầu
5. Deploy lên server (nếu cần)

## 📞 Hỗ trợ

Nếu gặp vấn đề trong quá trình cài đặt:
1. Kiểm tra phần Troubleshooting ở trên
2. Xem log lỗi chi tiết trong terminal
3. Đảm bảo tất cả dependencies đã được cài đặt
4. Kiểm tra phiên bản Node.js và MongoDB

Chúc bạn cài đặt thành công! 🎉










