// File này chứa dữ liệu mẫu để test website
// Chạy: node sample-data.js để thêm dữ liệu vào database

const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

// Import models
require('./models/User');
require('./models/Story');
require('./models/Chapter');
require('./models/Comment');
require('./models/Rating');

const User = mongoose.model('User');
const Story = mongoose.model('Story');
const Chapter = mongoose.model('Chapter');
const Comment = mongoose.model('Comment');
const Rating = mongoose.model('Rating');

// Kết nối MongoDB
mongoose.connect('mongodb://localhost:27017/truyen-tranh', {
  useNewUrlParser: true,
  useUnifiedTopology: true
});

const sampleData = async () => {
  try {
    console.log('🗑️  Xóa dữ liệu cũ...');
    await User.deleteMany({});
    await Story.deleteMany({});
    await Chapter.deleteMany({});
    await Comment.deleteMany({});
    await Rating.deleteMany({});

    console.log('👤 Tạo users mẫu...');
    
    // Tạo admin user
    const adminUser = await User.create({
      username: 'admin',
      email: 'admin@truyenvui.com',
      password: 'admin123',
      role: 'admin',
      avatar: 'https://i.pravatar.cc/150?img=1'
    });

    // Tạo regular users
    const users = [];
    for (let i = 1; i <= 10; i++) {
      const user = await User.create({
        username: `user${i}`,
        email: `user${i}@truyenvui.com`,
        password: 'password123',
        avatar: `https://i.pravatar.cc/150?img=${i + 1}`
      });
      users.push(user);
    }

    console.log('📚 Tạo stories mẫu...');
    
    const storyData = [
      {
        title: "One Piece",
        author: "Eiichiro Oda",
        description: "Monkey D. Luffy, một cậu bé có thân thể co giãn sau khi vô tình ăn phải Gomu Gomu no Mi, khám phá Grand Line với băng hải tặc Mũ Rơm của mình để tìm kiếm kho báu được gọi là 'One Piece' và trở thành Vua Hải Tặc tiếp theo.",
        cover: "https://images.unsplash.com/photo-1578662996442-48f60103fc96?w=300&h=400&fit=crop",
        genres: ["Hành động", "Phiêu lưu", "Hài hước"],
        status: "Đang tiến hành",
        views: 50000,
        likes: 2500,
        tags: ["hot", "popular", "shounen"],
        yearReleased: 1997,
        isAdult: false
      },
      {
        title: "Naruto",
        author: "Masashi Kishimoto", 
        description: "Câu chuyện kể về Uzumaki Naruto, một ninja trẻ tuổi tìm kiếm sự công nhận từ các ninja khác và ước mơ trở thành Hokage, lãnh đạo của làng ninja Hidden Leaf Village.",
        cover: "https://images.unsplash.com/photo-1578662996442-48f60103fc96?w=300&h=400&fit=crop",
        genres: ["Hành động", "Drama", "Siêu nhiên"],
        status: "Hoàn thành",
        views: 75000,
        likes: 3500,
        tags: ["classic", "ninja", "shounen"],
        yearReleased: 1999,
        isAdult: false
      },
      {
        title: "Attack on Titan",
        author: "Hajime Isayama",
        description: "Nhân loại sống trong sợ hãi về những gã khổng lồ ăn thịt người được gọi là Titans. Eren Yeager thề sẽ tiêu diệt tất cả Titans sau khi mẹ mình bị giết.",
        cover: "https://images.unsplash.com/photo-1578662996442-48f60103fc96?w=300&h=400&fit=crop",
        genres: ["Hành động", "Drama", "Kinh dị"],
        status: "Hoàn thành",
        views: 60000,
        likes: 4000,
        tags: ["dark", "psychological", "seinen"],
        yearReleased: 2009,
        isAdult: false
      },
      {
        title: "Demon Slayer",
        author: "Koyoharu Gotouge",
        description: "Kamado Tanjiro trở thành thợ săn quỷ để cứu em gái Nezuko đã bị biến thành quỷ và trả thù cho gia đình bị thảm sát.",
        cover: "https://images.unsplash.com/photo-1578662996442-48f60103fc96?w=300&h=400&fit=crop",
        genres: ["Hành động", "Siêu nhiên", "Drama"],
        status: "Hoàn thành",
        views: 45000,
        likes: 3200,
        tags: ["trending", "animation", "shounen"],
        yearReleased: 2016,
        isAdult: false
      },
      {
        title: "My Hero Academia",
        author: "Kohei Horikoshi",
        description: "Trong thế giới nơi 80% dân số có siêu năng lực, Midoriya Izuku không có năng lực nào nhưng vẫn ước mơ trở thành một siêu anh hùng.",
        cover: "https://images.unsplash.com/photo-1578662996442-48f60103fc96?w=300&h=400&fit=crop",
        genres: ["Hành động", "Học đường", "Siêu nhiên"],
        status: "Đang tiến hành",
        views: 40000,
        likes: 2800,
        tags: ["superhero", "school", "shounen"],
        yearReleased: 2014,
        isAdult: false
      },
      {
        title: "Tokyo Ghoul",
        author: "Sui Ishida",
        description: "Ken Kaneki là một sinh viên đại học bình thường cho đến khi cuộc hẹn hò với Rize, một ghoul ăn thịt người, biến cuộc đời anh hoàn toàn.",
        cover: "https://images.unsplash.com/photo-1578662996442-48f60103fc96?w=300&h=400&fit=crop",
        genres: ["Hành động", "Kinh dị", "Siêu nhiên"],
        status: "Hoàn thành",
        views: 55000,
        likes: 3800,
        tags: ["dark", "psychological", "seinen"],
        yearReleased: 2011,
        isAdult: true
      }
    ];

    const stories = [];
    for (const data of storyData) {
      const story = await Story.create({
        ...data,
        createdBy: adminUser._id,
        rating: {
          average: Math.random() * 2 + 3, // Rating từ 3-5
          count: Math.floor(Math.random() * 100) + 10
        }
      });
      stories.push(story);
    }

    console.log('📖 Tạo chapters mẫu...');
    
    // Tạo chapters cho mỗi story
    for (const story of stories) {
      const chapterCount = Math.floor(Math.random() * 20) + 5; // 5-25 chapters
      
      for (let i = 1; i <= chapterCount; i++) {
        await Chapter.create({
          title: `Chương ${i}: ${story.title} - Phần ${i}`,
          chapterNumber: i,
          content: `Đây là nội dung của chương ${i} trong truyện ${story.title}. 

Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.

Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur. Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit anim id est laborum.

Sed ut perspiciatis unde omnis iste natus error sit voluptatem accusantium doloremque laudantium, totam rem aperiam, eaque ipsa quae ab illo inventore veritatis et quasi architecto beatae vitae dicta sunt explicabo.

Nemo enim ipsam voluptatem quia voluptas sit aspernatur aut odit aut fugit, sed quia consequuntur magni dolores eos qui ratione voluptatem sequi nesciunt.`,
          story: story._id,
          views: Math.floor(Math.random() * 1000),
          createdBy: adminUser._id,
          publishedAt: new Date(Date.now() - Math.random() * 30 * 24 * 60 * 60 * 1000) // Random date in last 30 days
        });
      }
    }

    console.log('💬 Tạo comments mẫu...');
    
    // Tạo comments cho stories
    const commentTexts = [
      "Truyện hay quá! Không thể ngừng đọc được.",
      "Cốt truyện rất hấp dẫn, chờ chapter tiếp theo.",
      "Tác giả viết rất hay, nhân vật được xây dựng tốt.",
      "Đây là một trong những bộ truyện yêu thích của tôi.",
      "Plot twist tuyệt vời! Không thể đoán được.",
      "Art style đẹp quá, nội dung cũng hay.",
      "Chờ đợi bao lâu mới có chapter mới vậy?",
      "Truyện này làm tôi khóc huhu.",
      "Recommend cho mọi người đọc thử.",
      "5 sao cho bộ truyện tuyệt vời này!"
    ];

    for (const story of stories) {
      const commentCount = Math.floor(Math.random() * 15) + 5; // 5-20 comments per story
      
      for (let i = 0; i < commentCount; i++) {
        const randomUser = users[Math.floor(Math.random() * users.length)];
        const randomText = commentTexts[Math.floor(Math.random() * commentTexts.length)];
        
        await Comment.create({
          content: randomText,
          user: randomUser._id,
          story: story._id,
          likes: Math.floor(Math.random() * 20),
          createdAt: new Date(Date.now() - Math.random() * 30 * 24 * 60 * 60 * 1000)
        });
      }
    }

    console.log('⭐ Tạo ratings mẫu...');
    
    // Tạo ratings cho stories
    for (const story of stories) {
      const ratingCount = Math.floor(Math.random() * 30) + 10; // 10-40 ratings per story
      
      for (let i = 0; i < ratingCount; i++) {
        const randomUser = users[Math.floor(Math.random() * users.length)];
        
        try {
          await Rating.create({
            user: randomUser._id,
            story: story._id,
            rating: Math.floor(Math.random() * 3) + 3, // Rating 3-5
            review: Math.random() > 0.5 ? "Truyện hay, recommend!" : undefined
          });
        } catch (error) {
          // Skip if user already rated this story
        }
      }
    }

    console.log('✅ Hoàn thành tạo dữ liệu mẫu!');
    console.log(`
📊 Thống kê:
- Users: ${users.length + 1} (bao gồm 1 admin)
- Stories: ${stories.length}
- Chapters: Tổng cộng khoảng ${stories.length * 15} chapters
- Comments: Tổng cộng khoảng ${stories.length * 10} comments
- Ratings: Tổng cộng khoảng ${stories.length * 25} ratings

🔑 Tài khoản admin:
- Email: admin@truyenvui.com
- Password: admin123

👤 Tài khoản user mẫu:
- Email: user1@truyenvui.com đến user10@truyenvui.com
- Password: password123
    `);

  } catch (error) {
    console.error('❌ Lỗi khi tạo dữ liệu:', error);
  } finally {
    mongoose.connection.close();
  }
};

// Chạy function
sampleData();










