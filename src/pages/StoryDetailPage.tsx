import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { 
  Eye, 
  Star, 
  Heart, 
  Share2, 
  Calendar, 
  User, 
  BookOpen,
  MessageCircle,
  Play,
  Clock,
  Tag
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { Story, Chapter, Rating } from '../types';
import storyService from '../services/storyService';
import userService from '../services/userService';
import CommentSection from '../components/Comments/CommentSection';
import toast from 'react-hot-toast';

const StoryDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  
  const [story, setStory] = useState<Story | null>(null);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [ratings, setRatings] = useState<Rating[]>([]);
  const [userRating, setUserRating] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [showRatingModal, setShowRatingModal] = useState(false);
  const [newRating, setNewRating] = useState(5);
  const [newReview, setNewReview] = useState('');

  useEffect(() => {
    if (id) {
      fetchStoryDetails();
      if (user) {
        checkBookmarkStatus();
        fetchUserRating();
      }
    }
  }, [id, user]);

  const fetchStoryDetails = async () => {
    try {
      const data = await storyService.getStoryById(id!);
      setStory(data.story);
      setChapters(data.chapters);
      setRatings(data.ratings);
    } catch (error) {
      console.error('Error fetching story:', error);
      toast.error('Không thể tải thông tin truyện');
      navigate('/');
    } finally {
      setLoading(false);
    }
  };

  const checkBookmarkStatus = async () => {
    try {
      const bookmarks = await userService.getBookmarks({ limit: 1000 });
      const isBookmarked = bookmarks.bookmarks.some(
        bookmark => bookmark.story._id === id
      );
      setIsBookmarked(isBookmarked);
    } catch (error) {
      console.error('Error checking bookmark:', error);
    }
  };

  const fetchUserRating = async () => {
    try {
      const data = await userService.getUserRating(id!);
      setUserRating(data.rating);
    } catch (error) {
      console.error('Error fetching user rating:', error);
    }
  };

  const handleBookmark = async () => {
    if (!user) {
      toast.error('Vui lòng đăng nhập để sử dụng tính năng này');
      return;
    }

    try {
      const result = await userService.toggleBookmark(id!);
      setIsBookmarked(result.isBookmarked);
      toast.success(result.message);
    } catch (error) {
      toast.error('Có lỗi xảy ra');
    }
  };

  const handleRateStory = async () => {
    if (!user) {
      toast.error('Vui lòng đăng nhập để đánh giá');
      return;
    }

    try {
      await userService.rateStory(id!, {
        rating: newRating,
        review: newReview || undefined
      });
      
      setShowRatingModal(false);
      toast.success('Đánh giá thành công!');
      fetchStoryDetails();
      fetchUserRating();
    } catch (error) {
      toast.error('Có lỗi xảy ra khi đánh giá');
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('vi-VN');
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'Hoàn thành':
        return 'bg-green-100 text-green-800';
      case 'Đang tiến hành':
        return 'bg-blue-100 text-blue-800';
      case 'Tạm ngưng':
        return 'bg-yellow-100 text-yellow-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Đang tải...</p>
        </div>
      </div>
    );
  }

  if (!story) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-900 mb-4">Không tìm thấy truyện</h2>
          <Link to="/" className="text-primary-600 hover:text-primary-700">
            Về trang chủ
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Hero Section */}
      <div className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
            {/* Cover Image */}
            <div className="lg:col-span-1">
              <div className="relative aspect-[3/4] overflow-hidden rounded-lg shadow-lg">
                <img
                  src={story.cover}
                  alt={story.title}
                  className="w-full h-full object-cover"
                />
                <div className="absolute top-4 left-4">
                  <span className={`px-3 py-1 text-sm font-medium rounded ${getStatusColor(story.status)}`}>
                    {story.status}
                  </span>
                </div>
              </div>
            </div>

            {/* Story Info */}
            <div className="lg:col-span-3">
              <div className="space-y-6">
                {/* Title and basic info */}
                <div>
                  <h1 className="text-3xl font-bold text-gray-900 mb-2">
                    {story.title}
                  </h1>
                  <div className="flex items-center space-x-4 text-gray-600">
                    <div className="flex items-center space-x-1">
                      <User className="h-4 w-4" />
                      <span>{story.author}</span>
                    </div>
                    <div className="flex items-center space-x-1">
                      <Calendar className="h-4 w-4" />
                      <span>{formatDate(story.createdAt)}</span>
                    </div>
                    {story.yearReleased && (
                      <div className="flex items-center space-x-1">
                        <Clock className="h-4 w-4" />
                        <span>Năm phát hành: {story.yearReleased}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Stats */}
                <div className="flex items-center space-x-8">
                  <div className="flex items-center space-x-2">
                    <Eye className="h-5 w-5 text-gray-400" />
                    <span className="text-lg font-semibold">{story.views.toLocaleString()}</span>
                    <span className="text-gray-600">lượt xem</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Star className="h-5 w-5 text-yellow-500 fill-current" />
                    <span className="text-lg font-semibold">{story.rating.average.toFixed(1)}</span>
                    <span className="text-gray-600">({story.rating.count} đánh giá)</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <BookOpen className="h-5 w-5 text-gray-400" />
                    <span className="text-lg font-semibold">{chapters.length}</span>
                    <span className="text-gray-600">chương</span>
                  </div>
                </div>

                {/* Genres */}
                <div className="flex flex-wrap gap-2">
                  {story.genres.map((genre) => (
                    <Link
                      key={genre}
                      to={`/genres?genre=${encodeURIComponent(genre)}`}
                      className="px-3 py-1 bg-primary-100 text-primary-800 text-sm rounded-full hover:bg-primary-200 transition-colors"
                    >
                      {genre}
                    </Link>
                  ))}
                </div>

                {/* Tags */}
                {story.tags.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {story.tags.map((tag) => (
                      <span
                        key={tag}
                        className="inline-flex items-center px-2 py-1 bg-gray-100 text-gray-700 text-xs rounded"
                      >
                        <Tag className="h-3 w-3 mr-1" />
                        {tag}
                      </span>
                    ))}
                  </div>
                )}

                {/* Action Buttons */}
                <div className="flex flex-wrap gap-4">
                  {chapters.length > 0 && (
                    <Link
                      to={`/read/${chapters[0]._id}`}
                      className="inline-flex items-center px-6 py-3 bg-primary-600 text-white font-semibold rounded-lg hover:bg-primary-700 transition-colors"
                    >
                      <Play className="h-5 w-5 mr-2" />
                      Đọc từ đầu
                    </Link>
                  )}
                  
                  <button
                    onClick={handleBookmark}
                    className={`inline-flex items-center px-6 py-3 font-semibold rounded-lg transition-colors ${
                      isBookmarked
                        ? 'bg-red-100 text-red-700 hover:bg-red-200'
                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                    }`}
                  >
                    <Heart className={`h-5 w-5 mr-2 ${isBookmarked ? 'fill-current' : ''}`} />
                    {isBookmarked ? 'Đã yêu thích' : 'Yêu thích'}
                  </button>

                  <button
                    onClick={() => setShowRatingModal(true)}
                    className="inline-flex items-center px-6 py-3 bg-yellow-100 text-yellow-700 font-semibold rounded-lg hover:bg-yellow-200 transition-colors"
                  >
                    <Star className="h-5 w-5 mr-2" />
                    {userRating ? 'Cập nhật đánh giá' : 'Đánh giá'}
                  </button>

                  <button className="inline-flex items-center px-6 py-3 bg-gray-100 text-gray-700 font-semibold rounded-lg hover:bg-gray-200 transition-colors">
                    <Share2 className="h-5 w-5 mr-2" />
                    Chia sẻ
                  </button>
                </div>

                {/* Description */}
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 mb-3">Mô tả</h3>
                  <p className="text-gray-700 leading-relaxed">
                    {story.description}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Content Sections */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Content */}
          <div className="lg:col-span-2 space-y-8">
            {/* Chapters List */}
            <div className="bg-white rounded-lg shadow-sm p-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl font-bold text-gray-900">
                  Danh sách chương ({chapters.length})
                </h2>
                <div className="flex items-center space-x-2">
                  <button className="px-3 py-1 text-sm bg-gray-100 text-gray-700 rounded hover:bg-gray-200">
                    Mới nhất
                  </button>
                  <button className="px-3 py-1 text-sm bg-gray-100 text-gray-700 rounded hover:bg-gray-200">
                    Cũ nhất
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                {chapters.map((chapter) => (
                  <Link
                    key={chapter._id}
                    to={`/read/${chapter._id}`}
                    className="flex items-center justify-between p-4 bg-gray-50 hover:bg-gray-100 rounded-lg transition-colors group"
                  >
                    <div className="flex-1">
                      <h3 className="font-medium text-gray-900 group-hover:text-primary-600">
                        {chapter.title}
                      </h3>
                      <p className="text-sm text-gray-600">
                        {formatDate(chapter.publishedAt)}
                      </p>
                    </div>
                    <div className="flex items-center space-x-4 text-sm text-gray-500">
                      <div className="flex items-center space-x-1">
                        <Eye className="h-4 w-4" />
                        <span>{chapter.views}</span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </div>

          {/* Sidebar */}
          <div className="lg:col-span-1 space-y-6">
            {/* Story Info */}
            <div className="bg-white rounded-lg shadow-sm p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Thông tin</h3>
              <div className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600">Tác giả:</span>
                  <span className="font-medium">{story.author}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Trạng thái:</span>
                  <span className="font-medium">{story.status}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Ngôn ngữ:</span>
                  <span className="font-medium">{story.language}</span>
                </div>
                {story.yearReleased && (
                  <div className="flex justify-between">
                    <span className="text-gray-600">Năm phát hành:</span>
                    <span className="font-medium">{story.yearReleased}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-gray-600">Lượt xem:</span>
                  <span className="font-medium">{story.views.toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Đánh giá:</span>
                  <span className="font-medium">{story.rating.average.toFixed(1)}/5</span>
                </div>
              </div>
            </div>

            {/* Recent Ratings */}
            {ratings.length > 0 && (
              <div className="bg-white rounded-lg shadow-sm p-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Đánh giá gần đây</h3>
                <div className="space-y-4">
                  {ratings.slice(0, 5).map((rating) => (
                    <div key={rating._id} className="border-b border-gray-100 pb-3 last:border-b-0">
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-medium text-sm">{rating.user.username}</span>
                        <div className="flex items-center">
                          {[...Array(5)].map((_, i) => (
                            <Star
                              key={i}
                              className={`h-4 w-4 ${
                                i < rating.rating
                                  ? 'text-yellow-400 fill-current'
                                  : 'text-gray-300'
                              }`}
                            />
                          ))}
                        </div>
                      </div>
                      {rating.review && (
                        <p className="text-sm text-gray-600">{rating.review}</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Comments Section */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <CommentSection storyId={story._id} title="Bình luận về truyện" />
      </div>

      {/* Rating Modal */}
      {showRatingModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg p-6 w-full max-w-md">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">
              Đánh giá truyện
            </h3>
            
            {/* Rating Stars */}
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Điểm số
              </label>
              <div className="flex space-x-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    onClick={() => setNewRating(star)}
                    className="focus:outline-none"
                  >
                    <Star
                      className={`h-8 w-8 ${
                        star <= newRating
                          ? 'text-yellow-400 fill-current'
                          : 'text-gray-300'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            {/* Review Text */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Nhận xét (tùy chọn)
              </label>
              <textarea
                value={newReview}
                onChange={(e) => setNewReview(e.target.value)}
                rows={3}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                placeholder="Chia sẻ cảm nhận của bạn về truyện..."
              />
            </div>

            {/* Actions */}
            <div className="flex space-x-3">
              <button
                onClick={handleRateStory}
                className="flex-1 bg-primary-600 text-white py-2 px-4 rounded-md hover:bg-primary-700 transition-colors"
              >
                Đánh giá
              </button>
              <button
                onClick={() => setShowRatingModal(false)}
                className="flex-1 bg-gray-100 text-gray-700 py-2 px-4 rounded-md hover:bg-gray-200 transition-colors"
              >
                Hủy
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default StoryDetailPage;
