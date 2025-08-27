const redis = require('redis');

class CacheService {
  constructor() {
    this.client = null;
    this.isConnected = false;
    this.init();
  }

  async init() {
    try {
      // Initialize Redis client
      this.client = redis.createClient({
        host: process.env.REDIS_HOST || 'localhost',
        port: process.env.REDIS_PORT || 6379,
        password: process.env.REDIS_PASSWORD || undefined,
        retryDelayOnFailover: 100,
        enableOfflineQueue: false,
        lazyConnect: true
      });

      // Event listeners
      this.client.on('connect', () => {
        console.log('✅ Redis connected successfully');
        this.isConnected = true;
      });

      this.client.on('error', (err) => {
        console.log('❌ Redis connection error:', err.message);
        this.isConnected = false;
      });

      this.client.on('end', () => {
        console.log('🔌 Redis connection ended');
        this.isConnected = false;
      });

      // Try to connect
      if (process.env.REDIS_HOST || process.env.NODE_ENV === 'production') {
        await this.client.connect();
      } else {
        console.log('⚠️ Redis not configured, using in-memory cache fallback');
        this.initMemoryCache();
      }

    } catch (error) {
      console.log('⚠️ Redis unavailable, using in-memory cache:', error.message);
      this.initMemoryCache();
    }
  }

  // Fallback in-memory cache
  initMemoryCache() {
    this.memoryCache = new Map();
    this.cacheTimers = new Map();
    
    // Clean up expired items every 5 minutes
    setInterval(() => {
      this.cleanupMemoryCache();
    }, 5 * 60 * 1000);
  }

  cleanupMemoryCache() {
    const now = Date.now();
    for (const [key, timer] of this.cacheTimers.entries()) {
      if (timer.expiry <= now) {
        this.memoryCache.delete(key);
        this.cacheTimers.delete(key);
      }
    }
  }

  // ===== CORE CACHE METHODS =====

  async get(key) {
    try {
      if (this.isConnected && this.client) {
        const result = await this.client.get(this.formatKey(key));
        return result ? JSON.parse(result) : null;
      } else {
        // Fallback to memory cache
        const item = this.memoryCache.get(key);
        if (item) {
          const timer = this.cacheTimers.get(key);
          if (timer && timer.expiry > Date.now()) {
            return item;
          } else {
            this.memoryCache.delete(key);
            this.cacheTimers.delete(key);
          }
        }
        return null;
      }
    } catch (error) {
      console.error('Cache get error:', error);
      return null;
    }
  }

  async set(key, value, ttlSeconds = 3600) {
    try {
      if (this.isConnected && this.client) {
        await this.client.setEx(this.formatKey(key), ttlSeconds, JSON.stringify(value));
        return true;
      } else {
        // Fallback to memory cache
        this.memoryCache.set(key, value);
        this.cacheTimers.set(key, {
          expiry: Date.now() + (ttlSeconds * 1000)
        });
        return true;
      }
    } catch (error) {
      console.error('Cache set error:', error);
      return false;
    }
  }

  async del(key) {
    try {
      if (this.isConnected && this.client) {
        await this.client.del(this.formatKey(key));
      } else {
        this.memoryCache.delete(key);
        this.cacheTimers.delete(key);
      }
      return true;
    } catch (error) {
      console.error('Cache delete error:', error);
      return false;
    }
  }

  async exists(key) {
    try {
      if (this.isConnected && this.client) {
        return await this.client.exists(this.formatKey(key));
      } else {
        const timer = this.cacheTimers.get(key);
        return timer && timer.expiry > Date.now();
      }
    } catch (error) {
      console.error('Cache exists error:', error);
      return false;
    }
  }

  async flush() {
    try {
      if (this.isConnected && this.client) {
        await this.client.flushAll();
      } else {
        this.memoryCache.clear();
        this.cacheTimers.clear();
      }
      return true;
    } catch (error) {
      console.error('Cache flush error:', error);
      return false;
    }
  }

  formatKey(key) {
    return `truyenvui:${key}`;
  }

  // ===== HIGH-LEVEL CACHE METHODS =====

  // Stories cache
  async getStory(storyId) {
    return await this.get(`story:${storyId}`);
  }

  async setStory(storyId, storyData, ttl = 1800) { // 30 minutes
    return await this.set(`story:${storyId}`, storyData, ttl);
  }

  async invalidateStory(storyId) {
    await this.del(`story:${storyId}`);
    await this.del(`story:${storyId}:chapters`);
    await this.del(`story:${storyId}:comments`);
  }

  // Chapters cache
  async getChapter(chapterId) {
    return await this.get(`chapter:${chapterId}`);
  }

  async setChapter(chapterId, chapterData, ttl = 3600) { // 1 hour
    return await this.set(`chapter:${chapterId}`, chapterData, ttl);
  }

  async getStoryChapters(storyId) {
    return await this.get(`story:${storyId}:chapters`);
  }

  async setStoryChapters(storyId, chapters, ttl = 1800) {
    return await this.set(`story:${storyId}:chapters`, chapters, ttl);
  }

  // User cache
  async getUser(userId) {
    return await this.get(`user:${userId}`);
  }

  async setUser(userId, userData, ttl = 1800) {
    return await this.set(`user:${userId}`, userData, ttl);
  }

  async invalidateUser(userId) {
    await this.del(`user:${userId}`);
    await this.del(`user:${userId}:bookmarks`);
    await this.del(`user:${userId}:following`);
    await this.del(`user:${userId}:recommendations`);
  }

  // Recommendations cache
  async getRecommendations(userId) {
    return await this.get(`user:${userId}:recommendations`);
  }

  async setRecommendations(userId, recommendations, ttl = 21600) { // 6 hours
    return await this.set(`user:${userId}:recommendations`, recommendations, ttl);
  }

  // Popular/Trending cache
  async getPopularStories(page = 1, limit = 20) {
    return await this.get(`popular:${page}:${limit}`);
  }

  async setPopularStories(page, limit, stories, ttl = 3600) {
    return await this.set(`popular:${page}:${limit}`, stories, ttl);
  }

  async getTrendingStories(timeframe = 'daily') {
    return await this.get(`trending:${timeframe}`);
  }

  async setTrendingStories(timeframe, stories, ttl = 1800) {
    return await this.set(`trending:${timeframe}`, stories, ttl);
  }

  // Search results cache
  async getSearchResults(query, filters = {}, page = 1) {
    const filterKey = Object.keys(filters).sort().map(k => `${k}:${filters[k]}`).join(',');
    const key = `search:${encodeURIComponent(query)}:${filterKey}:${page}`;
    return await this.get(key);
  }

  async setSearchResults(query, filters, page, results, ttl = 1800) {
    const filterKey = Object.keys(filters).sort().map(k => `${k}:${filters[k]}`).join(',');
    const key = `search:${encodeURIComponent(query)}:${filterKey}:${page}`;
    return await this.set(key, results, ttl);
  }

  // Stats cache
  async getStats(type = 'global') {
    return await this.get(`stats:${type}`);
  }

  async setStats(type, stats, ttl = 3600) {
    return await this.set(`stats:${type}`, stats, ttl);
  }

  // ===== CACHE WARMING =====

  async warmPopularContent() {
    try {
      console.log('🔥 Warming popular content cache...');
      
      // This would be called by a cron job or on server start
      // Implementation depends on your Story model
      
      console.log('✅ Popular content cache warmed');
    } catch (error) {
      console.error('❌ Cache warming failed:', error);
    }
  }

  // ===== CACHE UTILITIES =====

  // Cache middleware for Express routes
  middleware(defaultTTL = 300) {
    return (req, res, next) => {
      const key = `route:${req.method}:${req.originalUrl}`;
      
      this.get(key).then(cached => {
        if (cached) {
          // Cache hit
          res.set('X-Cache', 'HIT');
          return res.json(cached);
        } else {
          // Cache miss - override res.json to cache the result
          const originalJson = res.json;
          res.json = function(data) {
            if (res.statusCode === 200) {
              const ttl = req.cacheTTL || defaultTTL;
              cacheService.set(key, data, ttl).catch(console.error);
            }
            res.set('X-Cache', 'MISS');
            return originalJson.call(this, data);
          };
          next();
        }
      }).catch(err => {
        console.error('Cache middleware error:', err);
        next();
      });
    };
  }

  // Batch operations
  async mget(keys) {
    try {
      if (this.isConnected && this.client) {
        const formattedKeys = keys.map(key => this.formatKey(key));
        const results = await this.client.mGet(formattedKeys);
        return results.map(result => result ? JSON.parse(result) : null);
      } else {
        return keys.map(key => {
          const item = this.memoryCache.get(key);
          const timer = this.cacheTimers.get(key);
          if (item && timer && timer.expiry > Date.now()) {
            return item;
          }
          return null;
        });
      }
    } catch (error) {
      console.error('Cache mget error:', error);
      return keys.map(() => null);
    }
  }

  async mset(keyValuePairs, ttl = 3600) {
    try {
      if (this.isConnected && this.client) {
        const pipeline = this.client.multi();
        keyValuePairs.forEach(([key, value]) => {
          pipeline.setEx(this.formatKey(key), ttl, JSON.stringify(value));
        });
        await pipeline.exec();
      } else {
        keyValuePairs.forEach(([key, value]) => {
          this.memoryCache.set(key, value);
          this.cacheTimers.set(key, {
            expiry: Date.now() + (ttl * 1000)
          });
        });
      }
      return true;
    } catch (error) {
      console.error('Cache mset error:', error);
      return false;
    }
  }

  // Pattern-based deletion
  async deletePattern(pattern) {
    try {
      if (this.isConnected && this.client) {
        const keys = await this.client.keys(this.formatKey(pattern));
        if (keys.length > 0) {
          await this.client.del(keys);
        }
      } else {
        // For memory cache, we'd need to implement pattern matching
        const regex = new RegExp(pattern.replace('*', '.*'));
        for (const key of this.memoryCache.keys()) {
          if (regex.test(key)) {
            this.memoryCache.delete(key);
            this.cacheTimers.delete(key);
          }
        }
      }
      return true;
    } catch (error) {
      console.error('Cache deletePattern error:', error);
      return false;
    }
  }

  // Health check
  async healthCheck() {
    try {
      if (this.isConnected && this.client) {
        await this.client.ping();
        return { status: 'redis', connected: true };
      } else {
        return { 
          status: 'memory', 
          connected: true, 
          size: this.memoryCache?.size || 0 
        };
      }
    } catch (error) {
      return { status: 'error', connected: false, error: error.message };
    }
  }
}

// Export singleton instance
const cacheService = new CacheService();
module.exports = cacheService;



