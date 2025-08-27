import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Heart, Search, Filter, Grid, List, Trash2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import StoryCard from '../../components/Common/StoryCard';
import { Story } from '../../types';
import userService from '../../services/userService';
import toast from 'react-hot-toast';

const BookmarksPage: React.FC = () => {
  const { user } = useAuth();
  const [bookmarks, setBookmarks] = useState<{ story: Story; addedAt: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('newest');

  useEffect(() => {
    if (user) {
      fetchBookmarks();
    }
  }, [user]);

  const fetchBookmarks = async () => {
    try {
      setLoading(true);
      const data = await userService.getBookmarks({ limit: 100 });
      setBookmarks(data.bookmarks);
    } catch (error) {
      console.error('Error fetching bookmarks:', error);
      toast.error('Không thể tải danh sách yêu thích');
    } finally {
      setLoading(false);
    }
  };

  const handleRemoveBookmark = async (storyId: string) => {
    if (!window.confirm('Bạn có chắc muốn xóa truyện này khỏi danh sách yêu thích?')) {
      return;
    }

    try {
      await userService.toggleBookmark(storyId);
      setBookmarks(prev => prev.filter(bookmark => bookmark.story._id !== storyId));
      toast.success('Đã xóa khỏi danh sách yêu thích');
    } catch (error) {
      toast.error('Có lỗi xảy ra khi xóa');
    }
  };

  const filteredBookmarks = bookmarks
    .filter(bookmark => {
      if (!searchQuery) return true;
      return bookmark.story.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
             bookmark.story.author.toLowerCase().includes(searchQuery.toLowerCase());
    })
    .sort((a, b) => {
      switch (sortBy) {
        case 'newest':
          return new Date(b.addedAt).getTime() - new Date(a.addedAt).getTime();
        case 'oldest':
          return new Date(a.addedAt).getTime() - new Date(b.addedAt).getTime();
        case 'title':
          return a.story.title.localeCompare(b.story.title);
        case 'author':
          return a.story.author.localeCompare(b.story.author);
        default:
          return 0;
      }
    });

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('vi-VN');
  };

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-900 mb-4">
            Vui lòng đăng nhập
          </h2>
          <Link to="/login" className="text-primary-600 hover:text-primary-700">
            Đăng nhập ngay
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="bg-white rounded-lg shadow-sm p-6 mb-8">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div className="flex items-center space-x-3">
              <Heart className="h-6 w-6 text-red-600 fill-current" />
              <div>
                <h1 className="text-2xl font-bold text-gray-900">
                  Truyện yêu thích
                </h1>
                <p className="text-gray-600">
                  {bookmarks.length} truyện đã được đánh dấu
                </p>
              </div>
            </div>

            {/* Search and Controls */}
            <div className="flex items-center space-x-4">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                <input
                  type="text"
                  placeholder="Tìm trong yêu thích..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                />
              </div>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              >
                <option value="newest">Mới nhất</option>
                <option value="oldest">Cũ nhất</option>
                <option value="title">Tên A-Z</option>
                <option value="author">Tác giả A-Z</option>
              </select>

              <div className="flex bg-gray-100 rounded-lg p-1">
                <button
                  onClick={() => setViewMode('grid')}
                  className={`p-2 rounded-md transition-colors ${
                    viewMode === 'grid' 
                      ? 'bg-white text-gray-900 shadow-sm' 
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  <Grid className="h-4 w-4" />
                </button>
                <button
                  onClick={() => setViewMode('list')}
                  className={`p-2 rounded-md transition-colors ${
                    viewMode === 'list' 
                      ? 'bg-white text-gray-900 shadow-sm' 
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  <List className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Content */}
        {loading ? (
          <div className="text-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto mb-4"></div>
            <p className="text-gray-600">Đang tải...</p>
          </div>
        ) : filteredBookmarks.length > 0 ? (
          <>
            {viewMode === 'grid' ? (
              <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
                {filteredBookmarks.map((bookmark) => (
                  <div key={bookmark.story._id} className="relative group">
                    <StoryCard story={bookmark.story} />
                    <button
                      onClick={() => handleRemoveBookmark(bookmark.story._id)}
                      className="absolute top-2 right-2 bg-red-600 text-white p-1.5 rounded-full opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-700"
                      title="Xóa khỏi yêu thích"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="bg-white rounded-lg shadow-sm overflow-hidden">
                {filteredBookmarks.map((bookmark, index) => (
                  <div 
                    key={bookmark.story._id} 
                    className={`p-4 hover:bg-gray-50 transition-colors ${
                      index !== filteredBookmarks.length - 1 ? 'border-b border-gray-100' : ''
                    }`}
                  >
                    <div className="flex items-center space-x-4">
                      <Link to={`/story/${bookmark.story._id}`} className="flex-shrink-0">
                        <img
                          src={bookmark.story.cover}
                          alt={bookmark.story.title}
                          className="h-16 w-12 object-cover rounded"
                        />
                      </Link>
                      
                      <div className="flex-1 min-w-0">
                        <Link 
                          to={`/story/${bookmark.story._id}`}
                          className="block"
                        >
                          <h3 className="text-lg font-semibold text-gray-900 hover:text-primary-600 transition-colors">
                            {bookmark.story.title}
                          </h3>
                          <p className="text-gray-600 mt-1">
                            Tác giả: {bookmark.story.author}
                          </p>
                          <p className="text-sm text-gray-500 mt-1">
                            Đã thêm vào: {formatDate(bookmark.addedAt)}
                          </p>
                        </Link>
                      </div>

                      <div className="flex items-center space-x-2">
                        <span className={`px-2 py-1 text-xs rounded ${
                          bookmark.story.status === 'Hoàn thành' 
                            ? 'bg-green-100 text-green-800'
                            : bookmark.story.status === 'Đang tiến hành'
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-yellow-100 text-yellow-800'
                        }`}>
                          {bookmark.story.status}
                        </span>
                        
                        <button
                          onClick={() => handleRemoveBookmark(bookmark.story._id)}
                          className="p-2 text-gray-400 hover:text-red-600 transition-colors"
                          title="Xóa khỏi yêu thích"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        ) : (
          <div className="text-center py-12 bg-white rounded-lg shadow-sm">
            <Heart className="h-16 w-16 text-gray-300 mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-gray-900 mb-2">
              {searchQuery ? 'Không tìm thấy truyện nào' : 'Chưa có truyện yêu thích'}
            </h3>
            <p className="text-gray-600 mb-6">
              {searchQuery 
                ? 'Thử tìm kiếm với từ khóa khác'
                : 'Hãy khám phá và đánh dấu những bộ truyện yêu thích của bạn'
              }
            </p>
            {!searchQuery && (
              <Link
                to="/"
                className="inline-flex items-center space-x-2 px-6 py-3 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
              >
                <Search className="h-4 w-4" />
                <span>Khám phá truyện</span>
              </Link>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default BookmarksPage;










