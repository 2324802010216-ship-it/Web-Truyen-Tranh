import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { 
  ChevronLeft, 
  ChevronRight, 
  Settings, 
  Home, 
  BookOpen,
  Type,
  Palette,
  Sun,
  Moon,
  Coffee,
  Minus,
  Plus,
  Menu,
  X
} from 'lucide-react';
import { useReading } from '../contexts/ReadingContext';
import { useAuth } from '../contexts/AuthContext';
import { Chapter } from '../types';
import chapterService from '../services/chapterService';
import userService from '../services/userService';
import toast from 'react-hot-toast';

const ReadingPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, updateUser } = useAuth();
  const { settings, updateSettings } = useReading();
  
  const [chapter, setChapter] = useState<Chapter | null>(null);
  const [prevChapter, setPrevChapter] = useState<Chapter | null>(null);
  const [nextChapter, setNextChapter] = useState<Chapter | null>(null);
  const [loading, setLoading] = useState(true);
  const [showSettings, setShowSettings] = useState(false);
  const [showMenu, setShowMenu] = useState(false);

  useEffect(() => {
    if (id) {
      fetchChapter();
    }
  }, [id]);

  const fetchChapter = async () => {
    try {
      setLoading(true);
      const data = await chapterService.getChapterById(id!);
      setChapter(data.chapter);
      setPrevChapter(data.prevChapter);
      setNextChapter(data.nextChapter);
    } catch (error) {
      console.error('Error fetching chapter:', error);
      toast.error('Không thể tải chương truyện');
      navigate('/');
    } finally {
      setLoading(false);
    }
  };

  const handlePrevChapter = () => {
    if (prevChapter) {
      navigate(`/read/${prevChapter._id}`);
    }
  };

  const handleNextChapter = () => {
    if (nextChapter) {
      navigate(`/read/${nextChapter._id}`);
    }
  };

  const handleFontSizeChange = (size: typeof settings.fontSize) => {
    updateSettings({ fontSize: size });
    if (user) {
      userService.updatePreferences({
        fontSize: size,
        fontFamily: settings.fontFamily,
        theme: settings.theme
      }).catch(console.error);
    }
  };

  const handleFontFamilyChange = (family: typeof settings.fontFamily) => {
    updateSettings({ fontFamily: family });
    if (user) {
      userService.updatePreferences({
        fontSize: settings.fontSize,
        fontFamily: family,
        theme: settings.theme
      }).catch(console.error);
    }
  };

  const handleThemeChange = (theme: typeof settings.theme) => {
    updateSettings({ theme: theme });
    if (user) {
      userService.updatePreferences({
        fontSize: settings.fontSize,
        fontFamily: settings.fontFamily,
        theme: theme
      }).catch(console.error);
    }
  };

  const getFontSizeClass = () => {
    switch (settings.fontSize) {
      case 'small': return 'text-reading-sm';
      case 'medium': return 'text-reading-base';
      case 'large': return 'text-reading-lg';
      case 'xlarge': return 'text-reading-xl';
      default: return 'text-reading-base';
    }
  };

  const getFontFamilyClass = () => {
    switch (settings.fontFamily) {
      case 'serif': return 'font-serif';
      case 'sans-serif': return 'font-sans';
      case 'monospace': return 'font-mono';
      default: return 'font-sans';
    }
  };

  const getThemeClass = () => {
    return `theme-${settings.theme}`;
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center theme-light">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Đang tải chương...</p>
        </div>
      </div>
    );
  }

  if (!chapter) {
    return (
      <div className="min-h-screen flex items-center justify-center theme-light">
        <div className="text-center">
          <h2 className="text-2xl font-bold mb-4">Không tìm thấy chương</h2>
          <Link to="/" className="text-primary-600 hover:text-primary-700">
            Về trang chủ
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen transition-all duration-300 ${getThemeClass()}`}>
      {/* Header */}
      <header className="sticky top-0 z-40 bg-opacity-95 backdrop-blur-sm border-b border-opacity-20">
        <div className="max-w-4xl mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            {/* Left: Back button and title */}
            <div className="flex items-center space-x-4 flex-1 min-w-0">
              <Link
                to={`/story/${chapter.story}`}
                className="p-2 rounded-lg hover:bg-opacity-10 hover:bg-gray-500 transition-colors"
              >
                <ChevronLeft className="h-5 w-5" />
              </Link>
              <div className="min-w-0 flex-1">
                <h1 className="font-semibold truncate">{chapter.title}</h1>
                <p className="text-sm opacity-70 truncate">
                  {typeof chapter.story === 'object' ? chapter.story.title : 'Truyện'}
                </p>
              </div>
            </div>

            {/* Right: Action buttons */}
            <div className="flex items-center space-x-2">
              <button
                onClick={() => setShowMenu(!showMenu)}
                className="p-2 rounded-lg hover:bg-opacity-10 hover:bg-gray-500 transition-colors md:hidden"
              >
                {showMenu ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>
              
              <div className="hidden md:flex items-center space-x-2">
                <Link
                  to="/"
                  className="p-2 rounded-lg hover:bg-opacity-10 hover:bg-gray-500 transition-colors"
                  title="Trang chủ"
                >
                  <Home className="h-5 w-5" />
                </Link>
                
                <button
                  onClick={() => setShowSettings(!showSettings)}
                  className="p-2 rounded-lg hover:bg-opacity-10 hover:bg-gray-500 transition-colors"
                  title="Cài đặt đọc"
                >
                  <Settings className="h-5 w-5" />
                </button>
              </div>
            </div>
          </div>

          {/* Mobile menu */}
          {showMenu && (
            <div className="md:hidden mt-3 pt-3 border-t border-opacity-20">
              <div className="flex items-center space-x-4">
                <Link
                  to="/"
                  className="flex items-center space-x-2 px-3 py-2 rounded-lg hover:bg-opacity-10 hover:bg-gray-500 transition-colors"
                  onClick={() => setShowMenu(false)}
                >
                  <Home className="h-4 w-4" />
                  <span className="text-sm">Trang chủ</span>
                </Link>
                
                <button
                  onClick={() => {
                    setShowSettings(!showSettings);
                    setShowMenu(false);
                  }}
                  className="flex items-center space-x-2 px-3 py-2 rounded-lg hover:bg-opacity-10 hover:bg-gray-500 transition-colors"
                >
                  <Settings className="h-4 w-4" />
                  <span className="text-sm">Cài đặt</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </header>

      {/* Settings Panel */}
      {showSettings && (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg p-6 w-full max-w-md max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-semibold text-gray-900">Cài đặt đọc</h3>
              <button
                onClick={() => setShowSettings(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-6">
              {/* Font Size */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-3">
                  <Type className="h-4 w-4 inline mr-2" />
                  Kích thước chữ
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { value: 'small', label: 'Nhỏ' },
                    { value: 'medium', label: 'Vừa' },
                    { value: 'large', label: 'Lớn' },
                    { value: 'xlarge', label: 'Rất lớn' }
                  ].map((size) => (
                    <button
                      key={size.value}
                      onClick={() => handleFontSizeChange(size.value as any)}
                      className={`px-3 py-2 text-sm rounded-md border transition-colors ${
                        settings.fontSize === size.value
                          ? 'bg-primary-600 text-white border-primary-600'
                          : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                      }`}
                    >
                      {size.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Font Family */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-3">
                  <BookOpen className="h-4 w-4 inline mr-2" />
                  Font chữ
                </label>
                <div className="space-y-2">
                  {[
                    { value: 'system', label: 'Hệ thống', class: 'font-sans' },
                    { value: 'serif', label: 'Serif', class: 'font-serif' },
                    { value: 'sans-serif', label: 'Sans-serif', class: 'font-sans' },
                    { value: 'monospace', label: 'Monospace', class: 'font-mono' }
                  ].map((font) => (
                    <button
                      key={font.value}
                      onClick={() => handleFontFamilyChange(font.value as any)}
                      className={`w-full px-3 py-2 text-left text-sm rounded-md border transition-colors ${font.class} ${
                        settings.fontFamily === font.value
                          ? 'bg-primary-600 text-white border-primary-600'
                          : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                      }`}
                    >
                      {font.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Theme */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-3">
                  <Palette className="h-4 w-4 inline mr-2" />
                  Chủ đề
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    onClick={() => handleThemeChange('light')}
                    className={`px-3 py-2 text-sm rounded-md border transition-colors flex items-center justify-center space-x-1 ${
                      settings.theme === 'light'
                        ? 'bg-primary-600 text-white border-primary-600'
                        : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                    }`}
                  >
                    <Sun className="h-4 w-4" />
                    <span>Sáng</span>
                  </button>
                  <button
                    onClick={() => handleThemeChange('dark')}
                    className={`px-3 py-2 text-sm rounded-md border transition-colors flex items-center justify-center space-x-1 ${
                      settings.theme === 'dark'
                        ? 'bg-primary-600 text-white border-primary-600'
                        : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                    }`}
                  >
                    <Moon className="h-4 w-4" />
                    <span>Tối</span>
                  </button>
                  <button
                    onClick={() => handleThemeChange('sepia')}
                    className={`px-3 py-2 text-sm rounded-md border transition-colors flex items-center justify-center space-x-1 ${
                      settings.theme === 'sepia'
                        ? 'bg-primary-600 text-white border-primary-600'
                        : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                    }`}
                  >
                    <Coffee className="h-4 w-4" />
                    <span>Sepia</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Content */}
      <main className="max-w-4xl mx-auto px-4 py-8">
        <article 
          className={`prose prose-lg max-w-none ${getFontSizeClass()} ${getFontFamilyClass()}`}
          style={{ 
            maxWidth: `${settings.maxWidth}px`,
            lineHeight: settings.lineHeight,
            margin: '0 auto'
          }}
        >
          {/* Chapter Title */}
          <header className="text-center mb-8 not-prose">
            <h1 className="text-2xl font-bold mb-2">{chapter.title}</h1>
            <div className="text-sm opacity-70">
              <span>Chương {chapter.chapterNumber}</span>
              {chapter.wordCount && (
                <span className="ml-4">{chapter.wordCount.toLocaleString()} từ</span>
              )}
            </div>
          </header>

          {/* Chapter Content */}
          <div 
            className="chapter-content"
            dangerouslySetInnerHTML={{ 
              __html: chapter.content.replace(/\n/g, '<br />') 
            }}
          />

          {/* Chapter Images */}
          {chapter.images && chapter.images.length > 0 && (
            <div className="not-prose my-8">
              <div className="grid gap-4">
                {chapter.images
                  .sort((a, b) => (a.order || 0) - (b.order || 0))
                  .map((image, index) => (
                    <div key={index} className="text-center">
                      <img
                        src={image.url}
                        alt={image.alt || `Hình ảnh ${index + 1}`}
                        className="max-w-full h-auto mx-auto rounded-lg shadow-sm"
                      />
                      {image.alt && (
                        <p className="text-sm mt-2 opacity-70">{image.alt}</p>
                      )}
                    </div>
                  ))}
              </div>
            </div>
          )}
        </article>

        {/* Navigation */}
        <nav className="mt-12 pt-8 border-t border-opacity-20">
          <div className="flex items-center justify-between">
            <div className="flex-1">
              {prevChapter && (
                <button
                  onClick={handlePrevChapter}
                  className="flex items-center space-x-2 px-4 py-2 rounded-lg hover:bg-opacity-10 hover:bg-gray-500 transition-colors"
                >
                  <ChevronLeft className="h-5 w-5" />
                  <div className="text-left">
                    <div className="text-sm opacity-70">Chương trước</div>
                    <div className="font-medium truncate max-w-xs">
                      {prevChapter.title}
                    </div>
                  </div>
                </button>
              )}
            </div>

            <div className="px-4">
              <Link
                to={`/story/${chapter.story}`}
                className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
              >
                Danh sách chương
              </Link>
            </div>

            <div className="flex-1 flex justify-end">
              {nextChapter && (
                <button
                  onClick={handleNextChapter}
                  className="flex items-center space-x-2 px-4 py-2 rounded-lg hover:bg-opacity-10 hover:bg-gray-500 transition-colors"
                >
                  <div className="text-right">
                    <div className="text-sm opacity-70">Chương tiếp</div>
                    <div className="font-medium truncate max-w-xs">
                      {nextChapter.title}
                    </div>
                  </div>
                  <ChevronRight className="h-5 w-5" />
                </button>
              )}
            </div>
          </div>
        </nav>

        {/* Quick Navigation */}
        <div className="mt-8 flex items-center justify-center space-x-4">
          <button
            onClick={handlePrevChapter}
            disabled={!prevChapter}
            className="p-3 rounded-full bg-primary-600 text-white disabled:bg-gray-400 disabled:cursor-not-allowed hover:bg-primary-700 transition-colors"
            title="Chương trước"
          >
            <ChevronLeft className="h-6 w-6" />
          </button>
          
          <span className="px-4 py-2 bg-opacity-10 bg-gray-500 rounded-lg text-sm">
            {chapter.chapterNumber}
          </span>
          
          <button
            onClick={handleNextChapter}
            disabled={!nextChapter}
            className="p-3 rounded-full bg-primary-600 text-white disabled:bg-gray-400 disabled:cursor-not-allowed hover:bg-primary-700 transition-colors"
            title="Chương tiếp"
          >
            <ChevronRight className="h-6 w-6" />
          </button>
        </div>
      </main>
    </div>
  );
};

export default ReadingPage;










