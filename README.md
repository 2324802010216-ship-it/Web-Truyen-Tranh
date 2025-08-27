# Website Đọc Truyện TruyệnVui

Một website đọc truyện hiện đại với đầy đủ tính năng, được xây dựng bằng React, Node.js và MongoDB.

## 🌟 Tính năng chính

### Cho người đọc:
- 📚 Kho truyện phong phú với nhiều thể loại
- 🔍 Tìm kiếm và lọc truyện thông minh
- 📖 Trải nghiệm đọc tùy chỉnh (font, màu sắc, theme)
- ❤️ Bookmark và lịch sử đọc
- ⭐ Đánh giá và bình luận truyện
- 📱 Responsive design cho mọi thiết bị
- 🎨 Giao diện đẹp mắt, thân thiện

### Cho quản trị viên:
- 👑 Panel quản trị đầy đủ
- ➕ Thêm, sửa, xóa truyện và chương
- 👥 Quản lý người dùng
- 📊 Thống kê và báo cáo

## 🛠️ Công nghệ sử dụng

### Backend:
- **Node.js** - Runtime JavaScript
- **Express** - Web framework
- **MongoDB** - Cơ sở dữ liệu NoSQL
- **Mongoose** - ODM cho MongoDB
- **JWT** - Xác thực người dùng
- **bcryptjs** - Mã hóa mật khẩu

### Frontend:
- **React** - Thư viện UI
- **TypeScript** - Type safety
- **Tailwind CSS** - Framework CSS
- **React Router** - Routing
- **Axios** - HTTP client
- **React Hot Toast** - Thông báo

## 📋 Yêu cầu hệ thống

- Node.js 16.0.0 trở lên
- MongoDB 4.4 trở lên
- npm hoặc yarn

## 🚀 Cài đặt và chạy

### 1. Clone repository
```bash
git clone <repository-url>
cd truyen-tranh-website
```

### 2. Cài đặt dependencies cho backend
```bash
npm install
```

### 3. Cài đặt dependencies cho frontend
```bash
cd client
npm install
cd ..
```

### 4. Cấu hình biến môi trường
Tạo file `.env` trong thư mục gốc:
```env
PORT=5000
MONGODB_URI=mongodb://localhost:27017/truyen-tranh
JWT_SECRET=your_jwt_secret_key_here_make_it_very_long_and_secure
NODE_ENV=development
```

### 5. Khởi động MongoDB
Đảm bảo MongoDB đang chạy trên máy của bạn.

### 6. Chạy ứng dụng

#### Chạy cả backend và frontend (khuyên dùng):
```bash
npm run dev
```

#### Hoặc chạy riêng lẻ:

**Backend only:**
```bash
npm run server
```

**Frontend only:**
```bash
npm run client
```

### 7. Truy cập ứng dụng
- Frontend: http://localhost:3000
- Backend API: http://localhost:5000

## 📁 Cấu trúc thư mục

```
truyen-tranh-website/
├── client/                 # React frontend
│   ├── public/
│   ├── src/
│   │   ├── components/     # React components
│   │   ├── contexts/       # React contexts
│   │   ├── pages/          # Trang web
│   │   ├── services/       # API services
│   │   ├── types/          # TypeScript types
│   │   └── utils/          # Utility functions
│   └── package.json
├── models/                 # MongoDB models
├── routes/                 # Express routes
├── middleware/             # Express middleware
├── config.js              # Cấu hình ứng dụng
├── server.js              # Entry point backend
├── package.json
└── README.md
```

## 🎯 API Endpoints

### Authentication
- `POST /api/auth/register` - Đăng ký
- `POST /api/auth/login` - Đăng nhập
- `GET /api/auth/me` - Lấy thông tin user

### Stories
- `GET /api/stories` - Lấy danh sách truyện
- `GET /api/stories/featured` - Lấy truyện nổi bật
- `GET /api/stories/:id` - Lấy chi tiết truyện
- `POST /api/stories` - Tạo truyện mới (Admin)
- `PUT /api/stories/:id` - Cập nhật truyện (Admin)
- `DELETE /api/stories/:id` - Xóa truyện (Admin)

### Chapters
- `GET /api/chapters/:id` - Lấy chi tiết chương
- `POST /api/chapters` - Tạo chương mới (Admin)
- `PUT /api/chapters/:id` - Cập nhật chương (Admin)
- `DELETE /api/chapters/:id` - Xóa chương (Admin)

### Users
- `PUT /api/users/profile` - Cập nhật profile
- `PUT /api/users/preferences` - Cập nhật preferences
- `POST /api/users/bookmark/:storyId` - Toggle bookmark
- `GET /api/users/bookmarks` - Lấy danh sách bookmark
- `GET /api/users/history` - Lấy lịch sử đọc
- `POST /api/users/rate/:storyId` - Đánh giá truyện

### Comments
- `GET /api/comments` - Lấy bình luận
- `POST /api/comments` - Tạo bình luận
- `POST /api/comments/:id/like` - Like/unlike bình luận
- `PUT /api/comments/:id` - Sửa bình luận
- `DELETE /api/comments/:id` - Xóa bình luận

## 👥 Phân quyền

### User (Người dùng thường):
- Đọc truyện
- Bình luận và đánh giá
- Bookmark và lịch sử
- Cập nhật profile

### Admin (Quản trị viên):
- Tất cả quyền của User
- Thêm, sửa, xóa truyện
- Thêm, sửa, xóa chương
- Quản lý bình luận
- Quản lý người dùng

## 🎨 Tùy chỉnh giao diện đọc

Website hỗ trợ nhiều tùy chỉnh cho trải nghiệm đọc:

### Font chữ:
- System (mặc định)
- Serif
- Sans-serif
- Monospace

### Kích thước chữ:
- Small (14px)
- Medium (16px) - mặc định
- Large (18px)
- Extra Large (20px)

### Theme:
- Light (sáng) - mặc định
- Dark (tối)
- Sepia (vàng cổ điển)

## 🔧 Phát triển thêm

### Để thêm tính năng mới:

1. **Backend**: Thêm route trong `/routes/`, model trong `/models/`
2. **Frontend**: Thêm component trong `/client/src/components/`, service trong `/client/src/services/`
3. **Database**: Cập nhật schema trong models

### Để thêm trang mới:

1. Tạo component trong `/client/src/pages/`
2. Thêm route trong `/client/src/App.tsx`
3. Thêm navigation link trong Header component

## 📝 Đóng góp

1. Fork repository
2. Tạo feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to branch (`git push origin feature/AmazingFeature`)
5. Tạo Pull Request

## 📄 License

Dự án này được phân phối dưới MIT License. Xem file `LICENSE` để biết thêm chi tiết.

## 🆘 Hỗ trợ

Nếu bạn gặp vấn đề hoặc có câu hỏi, vui lòng:

1. Kiểm tra phần Issues trên GitHub
2. Tạo Issue mới nếu chưa có
3. Liên hệ qua email: support@truyenvui.com

## 🙏 Cảm ơn

Cảm ơn tất cả những người đã đóng góp cho dự án này!










