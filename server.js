const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
require('dotenv').config();

const app = express();

// Middleware
app.use(helmet());
app.use(compression());

// CORS configuration
const corsOptions = {
  origin: function (origin, callback) {
    // Cho phép requests không có origin (mobile apps, etc.)
    if (!origin) return callback(null, true);
    
    // Cho phép localhost
    const allowedOrigins = [
      'http://localhost:3001',
      'http://localhost:5001',
    ];
    
    const isAllowed = allowedOrigins.some(pattern => {
      if (typeof pattern === 'string') {
        return pattern === origin;
      }
      return pattern.test(origin);
    });
    
    if (isAllowed) {
      callback(null, true);
    } else {
      console.log('CORS blocked origin:', origin);
      callback(null, true); // Tạm thời cho phép tất cả trong development
    }
  },
  credentials: true
};

app.use(cors(corsOptions));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 phút
  max: 100 // Giới hạn 100 requests mỗi 15 phút
});
app.use(limiter);

// Routes - Core working routes only
app.use('/api/auth', require('./routes/auth'));
app.use('/api/users', require('./routes/users'));
app.use('/api/stories', require('./routes/stories'));
app.use('/api/chapters', require('./routes/chapters'));
app.use('/api/comments', require('./routes/comments'));
app.use('/api/reports', require('./routes/reports'));
app.use('/api/admin', require('./routes/admin'));

// Advanced routes with known issues (temporarily disabled)
// app.use('/api/donations', require('./routes/donations')); // TODO: Fix route validation syntax
// app.use('/api/notifications', require('./server/routes/notifications')); // TODO: VAPID keys needed
// app.use('/api/recommendations', require('./routes/recommendations')); // TODO: Express validation syntax  
// app.use('/api/social', require('./routes/social')); // TODO: Auth middleware issue

// Health check
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    timestamp: new Date(),
    message: 'Server is running normally'
  });
});

// Serve uploaded files
const path = require('path');
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Sitemap XML
app.get('/sitemap.xml', async (req, res) => {
  try {
    const Story = require('./models/Story');
    const Chapter = require('./models/Chapter');
    const baseUrl = process.env.SITE_URL || `${req.protocol}://${req.get('host')}`;

    const stories = await Story.find().select('_id lastUpdated');
    const chapters = await Chapter.find().select('_id updatedAt');

    const urls = [
      `${baseUrl}/`,
      `${baseUrl}/genres`,
      `${baseUrl}/ranking`,
      `${baseUrl}/latest`,
      `${baseUrl}/completed`
    ]
    .map(u => `<url><loc>${u}</loc><changefreq>daily</changefreq><priority>0.8</priority></url>`)
    .join('');

    const storyUrls = stories.map(s => `
      <url>
        <loc>${baseUrl}/story/${s._id}</loc>
        <changefreq>daily</changefreq>
        <priority>0.7</priority>
      </url>
    `).join('');

    const chapterUrls = chapters.map(c => `
      <url>
        <loc>${baseUrl}/read/${c._id}</loc>
        <changefreq>weekly</changefreq>
        <priority>0.5</priority>
      </url>
    `).join('');

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
    <urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
      ${urls}
      ${storyUrls}
      ${chapterUrls}
    </urlset>`;

    res.header('Content-Type', 'application/xml');
    res.send(xml);
  } catch (err) {
    res.status(500).send('Error generating sitemap');
  }
});

// RSS feed
app.get('/rss.xml', async (req, res) => {
  try {
    const Story = require('./models/Story');
    const baseUrl = process.env.SITE_URL || `${req.protocol}://${req.get('host')}`;
    const recent = await Story.find().sort({ lastUpdated: -1 }).limit(30);
    const items = recent.map(s => `
      <item>
        <title><![CDATA[${s.title}]]></title>
        <link>${baseUrl}/story/${s._id}</link>
        <guid>${s._id}</guid>
        <description><![CDATA[${(s.description || '').slice(0, 300)}]]></description>
        <pubDate>${new Date(s.lastUpdated || s.createdAt).toUTCString()}</pubDate>
      </item>
    `).join('');

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
    <rss version="2.0">
      <channel>
        <title>TruyệnVui - Mới cập nhật</title>
        <link>${baseUrl}</link>
        <description>Các truyện cập nhật mới nhất</description>
        ${items}
      </channel>
    </rss>`;

    res.header('Content-Type', 'application/rss+xml');
    res.send(xml);
  } catch (err) {
    res.status(500).send('Error generating RSS');
  }
});

// Serve static files in production
if (process.env.NODE_ENV === 'production') {
  const path = require('path');
  app.use(express.static('client/build'));
  
  app.get('*', (req, res) => {
    res.sendFile(path.resolve(__dirname, 'client', 'build', 'index.html'));
  });
}

// MongoDB connection
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/truyen-tranh', {
  useNewUrlParser: true,
  useUnifiedTopology: true
})
.then(() => console.log('✅ Kết nối MongoDB thành công'))
.catch(err => {
  console.error('❌ Lỗi kết nối MongoDB:', err.message);
  console.log('⚠️ Server sẽ chạy mà không có database. Vui lòng cài đặt MongoDB để có đầy đủ tính năng.');
});

const PORT = process.env.PORT || 5001;

app.listen(PORT, () => {
  console.log(`🚀 Server đang chạy trên port ${PORT}`);
});
