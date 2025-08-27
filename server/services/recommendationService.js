const { UserPreference, UserInteraction, StorySimilarity, RecommendationResult, TrendingStory } = require('../models/Recommendation');
const Story = require('../../models/Story');
const User = require('../../models/User');

class RecommendationService {
  constructor() {
    this.SIMILARITY_THRESHOLD = 0.1;
    this.MAX_RECOMMENDATIONS = 20;
    this.CACHE_DURATION = 6 * 60 * 60 * 1000; // 6 hours
  }

  // Main recommendation engine
  async getRecommendations(userId, options = {}) {
    try {
      const {
        limit = 10,
        excludeIds = [],
        algorithm = 'HYBRID',
        forceRefresh = false
      } = options;

      // Check for cached recommendations
      if (!forceRefresh) {
        const cached = await this.getCachedRecommendations(userId, limit);
        if (cached && cached.length > 0) {
          console.log(`[Recommendation] Using cached recommendations for user ${userId}`);
          return cached;
        }
      }

      // Get user preferences and interactions
      const [userPrefs, userInteractions] = await Promise.all([
        this.getUserPreferences(userId),
        this.getUserInteractions(userId, { limit: 500 })
      ]);

      let recommendations = [];

      switch (algorithm) {
        case 'COLLABORATIVE':
          recommendations = await this.collaborativeFiltering(userId, userInteractions, limit * 2);
          break;
        case 'CONTENT_BASED':
          recommendations = await this.contentBasedFiltering(userId, userPrefs, userInteractions, limit * 2);
          break;
        case 'POPULARITY':
          recommendations = await this.popularityBasedRecommendations(limit * 2);
          break;
        case 'TRENDING':
          recommendations = await this.trendingRecommendations('DAILY', limit * 2);
          break;
        default: // HYBRID
          recommendations = await this.hybridRecommendations(userId, userPrefs, userInteractions, limit * 2);
      }

      // Filter out excluded stories and user's read stories
      const readStoryIds = userInteractions
        .filter(i => i.interactionType === 'READ' || i.interactionType === 'bookmark')
        .map(i => i.storyId.toString());
      
      const allExcluded = [...excludeIds, ...readStoryIds];
      
      recommendations = recommendations
        .filter(rec => !allExcluded.includes(rec.storyId.toString()))
        .slice(0, limit);

      // Add diversity
      recommendations = this.addDiversity(recommendations);

      // Cache the results
      await this.cacheRecommendations(userId, recommendations, algorithm);

      console.log(`[Recommendation] Generated ${recommendations.length} recommendations for user ${userId}`);
      return recommendations;

    } catch (error) {
      console.error('[Recommendation] Error generating recommendations:', error);
      // Fallback to popular stories
      return await this.popularityBasedRecommendations(options.limit || 10);
    }
  }

  // Collaborative Filtering
  async collaborativeFiltering(userId, userInteractions, limit) {
    try {
      // Find similar users based on interaction patterns
      const userStoryIds = userInteractions.map(i => i.storyId);
      
      if (userStoryIds.length === 0) {
        return await this.popularityBasedRecommendations(limit);
      }

      // Find users who interacted with similar stories
      const similarUsers = await UserInteraction.aggregate([
        {
          $match: {
            storyId: { $in: userStoryIds },
            userId: { $ne: userId }
          }
        },
        {
          $group: {
            _id: '$userId',
            commonStories: { $addToSet: '$storyId' },
            totalInteractions: { $sum: '$interactionValue' }
          }
        },
        {
          $addFields: {
            similarity: {
              $divide: [
                { $size: '$commonStories' },
                { $add: [{ $size: '$commonStories' }, userStoryIds.length] }
              ]
            }
          }
        },
        { $match: { similarity: { $gte: this.SIMILARITY_THRESHOLD } } },
        { $sort: { similarity: -1 } },
        { $limit: 50 }
      ]);

      if (similarUsers.length === 0) {
        return await this.contentBasedFiltering(userId, null, userInteractions, limit);
      }

      // Get recommendations from similar users
      const similarUserIds = similarUsers.map(u => u._id);
      
      const recommendations = await UserInteraction.aggregate([
        {
          $match: {
            userId: { $in: similarUserIds },
            storyId: { $nin: userStoryIds }
          }
        },
        {
          $group: {
            _id: '$storyId',
            score: { $sum: '$interactionValue' },
            userCount: { $sum: 1 }
          }
        },
        {
          $addFields: {
            normalizedScore: {
              $divide: ['$score', '$userCount']
            }
          }
        },
        { $sort: { normalizedScore: -1 } },
        { $limit: limit },
        {
          $lookup: {
            from: 'stories',
            localField: '_id',
            foreignField: '_id',
            as: 'story'
          }
        },
        { $unwind: '$story' },
        {
          $project: {
            storyId: '$_id',
            score: { $divide: ['$normalizedScore', 10] }, // Normalize to 0-1
            reasoning: [{
              factor: 'SIMILAR_USERS',
              weight: 1,
              description: `${this.userCount} người dùng tương tự đã thích`
            }],
            algorithmUsed: 'COLLABORATIVE',
            story: '$story'
          }
        }
      ]);

      return recommendations;

    } catch (error) {
      console.error('[Recommendation] Collaborative filtering error:', error);
      return [];
    }
  }

  // Content-Based Filtering
  async contentBasedFiltering(userId, userPrefs, userInteractions, limit) {
    try {
      // Get user preferences or build from interactions
      if (!userPrefs) {
        userPrefs = await this.buildPreferencesFromInteractions(userId, userInteractions);
      }

      if (!userPrefs || userPrefs.preferredGenres.length === 0) {
        return await this.popularityBasedRecommendations(limit);
      }

      // Build query based on preferences
      const genreQuery = {
        $or: userPrefs.preferredGenres.map(g => ({
          genres: { $in: [g.genre] }
        }))
      };

      const authorQuery = userPrefs.preferredAuthors.length > 0 ? {
        author: { $in: userPrefs.preferredAuthors.map(a => a.author) }
      } : {};

      const tagQuery = userPrefs.preferredTags.length > 0 ? {
        tags: { $in: userPrefs.preferredTags.map(t => t.tag) }
      } : {};

      // Find stories matching preferences
      const stories = await Story.find({
        $or: [genreQuery, authorQuery, tagQuery].filter(q => Object.keys(q).length > 0),
        status: userPrefs.preferredStatus !== 'ANY' ? userPrefs.preferredStatus : { $exists: true }
      })
      .limit(limit * 2)
      .populate('author', 'name')
      .lean();

      // Calculate content-based scores
      const recommendations = stories.map(story => {
        let score = 0;
        const reasoning = [];

        // Genre matching
        const genreMatches = story.genres.filter(g => 
          userPrefs.preferredGenres.some(pg => pg.genre === g)
        );
        if (genreMatches.length > 0) {
          const genreScore = genreMatches.reduce((sum, genre) => {
            const pref = userPrefs.preferredGenres.find(pg => pg.genre === genre);
            return sum + (pref ? pref.weight / 10 : 0);
          }, 0) / genreMatches.length;
          score += genreScore * 0.4;
          reasoning.push({
            factor: 'GENRE_MATCH',
            weight: 0.4,
            description: `Khớp với thể loại yêu thích: ${genreMatches.join(', ')}`
          });
        }

        // Author matching
        const authorMatch = userPrefs.preferredAuthors.find(pa => pa.author === story.author);
        if (authorMatch) {
          const authorScore = authorMatch.weight / 10;
          score += authorScore * 0.3;
          reasoning.push({
            factor: 'AUTHOR_MATCH',
            weight: 0.3,
            description: `Tác giả yêu thích: ${story.author}`
          });
        }

        // Tag matching
        const tagMatches = story.tags.filter(t => 
          userPrefs.preferredTags.some(pt => pt.tag === t)
        );
        if (tagMatches.length > 0) {
          const tagScore = tagMatches.reduce((sum, tag) => {
            const pref = userPrefs.preferredTags.find(pt => pt.tag === tag);
            return sum + (pref ? pref.weight / 10 : 0);
          }, 0) / tagMatches.length;
          score += tagScore * 0.3;
          reasoning.push({
            factor: 'TAG_MATCH',
            weight: 0.3,
            description: `Khớp với tags: ${tagMatches.join(', ')}`
          });
        }

        return {
          storyId: story._id,
          score: Math.min(score, 1),
          reasoning,
          algorithmUsed: 'CONTENT_BASED',
          story
        };
      });

      return recommendations
        .filter(r => r.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, limit);

    } catch (error) {
      console.error('[Recommendation] Content-based filtering error:', error);
      return [];
    }
  }

  // Popularity-Based Recommendations
  async popularityBasedRecommendations(limit) {
    try {
      const popular = await Story.aggregate([
        { $match: { status: { $exists: true } } },
        {
          $addFields: {
            popularityScore: {
              $add: [
                { $multiply: [{ $ifNull: ['$stats.views', 0] }, 0.4] },
                { $multiply: [{ $ifNull: ['$stats.bookmarks', 0] }, 3] },
                { $multiply: [{ $ifNull: ['$stats.comments', 0] }, 2] },
                { $multiply: [{ $ifNull: ['$stats.rating', 0] }, { $ifNull: ['$stats.ratingCount', 0] }, 0.5] }
              ]
            }
          }
        },
        { $sort: { popularityScore: -1 } },
        { $limit: limit }
      ]);

      return popular.map((story, index) => ({
        storyId: story._id,
        score: Math.max(0.8 - (index * 0.02), 0.3), // Decreasing score
        reasoning: [{
          factor: 'TRENDING',
          weight: 1,
          description: `Truyện phổ biến #${index + 1}`
        }],
        algorithmUsed: 'POPULARITY',
        story
      }));

    } catch (error) {
      console.error('[Recommendation] Popularity-based error:', error);
      return [];
    }
  }

  // Hybrid Recommendations
  async hybridRecommendations(userId, userPrefs, userInteractions, limit) {
    try {
      const [collaborative, contentBased, trending] = await Promise.all([
        this.collaborativeFiltering(userId, userInteractions, Math.ceil(limit * 0.4)),
        this.contentBasedFiltering(userId, userPrefs, userInteractions, Math.ceil(limit * 0.4)),
        this.trendingRecommendations('DAILY', Math.ceil(limit * 0.2))
      ]);

      // Combine and weight the recommendations
      const combined = [
        ...collaborative.map(r => ({ ...r, hybridWeight: 0.4 })),
        ...contentBased.map(r => ({ ...r, hybridWeight: 0.4 })),
        ...trending.map(r => ({ ...r, hybridWeight: 0.2 }))
      ];

      // Remove duplicates and combine scores
      const uniqueRecs = {};
      combined.forEach(rec => {
        const id = rec.storyId.toString();
        if (!uniqueRecs[id]) {
          uniqueRecs[id] = { ...rec, score: rec.score * rec.hybridWeight };
        } else {
          uniqueRecs[id].score += rec.score * rec.hybridWeight;
          uniqueRecs[id].reasoning = [...uniqueRecs[id].reasoning, ...rec.reasoning];
        }
      });

      return Object.values(uniqueRecs)
        .map(rec => ({ ...rec, algorithmUsed: 'HYBRID' }))
        .sort((a, b) => b.score - a.score)
        .slice(0, limit);

    } catch (error) {
      console.error('[Recommendation] Hybrid recommendations error:', error);
      return await this.popularityBasedRecommendations(limit);
    }
  }

  // Trending Recommendations
  async trendingRecommendations(timeframe = 'DAILY', limit = 10) {
    try {
      const trending = await TrendingStory.find({ timeframe })
        .sort({ trendingScore: -1 })
        .limit(limit)
        .populate('storyId')
        .lean();

      return trending.map((item, index) => ({
        storyId: item.storyId._id,
        score: Math.max(0.9 - (index * 0.05), 0.4),
        reasoning: [{
          factor: 'TRENDING',
          weight: 1,
          description: `Đang thịnh hành hôm nay`
        }],
        algorithmUsed: 'TRENDING',
        story: item.storyId
      }));

    } catch (error) {
      console.error('[Recommendation] Trending recommendations error:', error);
      return [];
    }
  }

  // User Interaction Tracking
  async trackInteraction(userId, storyId, interactionType, metadata = {}) {
    try {
      const interactionValue = UserInteraction.getInteractionScore(interactionType, metadata);
      
      const interaction = new UserInteraction({
        userId,
        storyId,
        interactionType,
        interactionValue,
        metadata
      });

      await interaction.save();

      // Update user preferences periodically
      if (Math.random() < 0.1) { // 10% chance to update preferences
        await this.updateUserPreferences(userId);
      }

      console.log(`[Recommendation] Tracked ${interactionType} for user ${userId} on story ${storyId}`);
      return interaction;

    } catch (error) {
      console.error('[Recommendation] Error tracking interaction:', error);
    }
  }

  // Update User Preferences
  async updateUserPreferences(userId) {
    try {
      const interactions = await UserInteraction.find({ userId })
        .populate('storyId')
        .sort({ timestamp: -1 })
        .limit(200);

      let userPrefs = await UserPreference.findOne({ userId });
      if (!userPrefs) {
        userPrefs = new UserPreference({ userId });
      }

      await userPrefs.updateFromInteractions(interactions);
      console.log(`[Recommendation] Updated preferences for user ${userId}`);

    } catch (error) {
      console.error('[Recommendation] Error updating user preferences:', error);
    }
  }

  // Helper methods
  async getUserPreferences(userId) {
    return await UserPreference.findOne({ userId });
  }

  async getUserInteractions(userId, options = {}) {
    const { limit = 100, types = null } = options;
    const query = { userId };
    
    if (types) {
      query.interactionType = { $in: types };
    }

    return await UserInteraction.find(query)
      .sort({ timestamp: -1 })
      .limit(limit)
      .populate('storyId');
  }

  async getCachedRecommendations(userId, limit) {
    const cached = await RecommendationResult.findOne({
      userId,
      expiresAt: { $gt: new Date() }
    }).sort({ generatedAt: -1 });

    if (cached) {
      return cached.recommendations
        .slice(0, limit)
        .map(rec => ({
          ...rec,
          storyId: rec.storyId
        }));
    }

    return null;
  }

  async cacheRecommendations(userId, recommendations, algorithm) {
    try {
      // Remove old cached results
      await RecommendationResult.deleteMany({ userId });

      // Cache new results
      const result = new RecommendationResult({
        userId,
        recommendations: recommendations.map(rec => ({
          storyId: rec.storyId,
          score: rec.score,
          reasoning: rec.reasoning,
          algorithmUsed: rec.algorithmUsed
        })),
        algorithmMetrics: {
          contentBasedWeight: algorithm === 'CONTENT_BASED' ? 1 : 0.4,
          collaborativeWeight: algorithm === 'COLLABORATIVE' ? 1 : 0.4,
          popularityWeight: algorithm === 'POPULARITY' ? 1 : 0.2
        }
      });

      await result.save();
    } catch (error) {
      console.error('[Recommendation] Error caching recommendations:', error);
    }
  }

  addDiversity(recommendations) {
    // Add diversity by ensuring different genres/authors
    const seenGenres = new Set();
    const seenAuthors = new Set();
    const diversified = [];

    for (const rec of recommendations) {
      const story = rec.story;
      if (!story) continue;

      const hasNewGenre = story.genres && story.genres.some(g => !seenGenres.has(g));
      const hasNewAuthor = story.author && !seenAuthors.has(story.author);

      if (diversified.length < 3 || hasNewGenre || hasNewAuthor) {
        diversified.push(rec);
        if (story.genres) story.genres.forEach(g => seenGenres.add(g));
        if (story.author) seenAuthors.add(story.author);
      }
    }

    // Fill remaining slots
    for (const rec of recommendations) {
      if (diversified.length >= recommendations.length) break;
      if (!diversified.find(d => d.storyId.toString() === rec.storyId.toString())) {
        diversified.push(rec);
      }
    }

    return diversified;
  }

  async buildPreferencesFromInteractions(userId, interactions) {
    // Temporary preference building from interactions
    const genreCount = {};
    const authorCount = {};
    
    interactions.forEach(interaction => {
      if (interaction.storyId && interaction.storyId.genres) {
        interaction.storyId.genres.forEach(genre => {
          genreCount[genre] = (genreCount[genre] || 0) + interaction.interactionValue;
        });
      }
      
      if (interaction.storyId && interaction.storyId.author) {
        const author = interaction.storyId.author;
        authorCount[author] = (authorCount[author] || 0) + interaction.interactionValue;
      }
    });

    return {
      preferredGenres: Object.entries(genreCount)
        .map(([genre, count]) => ({ genre, weight: Math.min(count / 5, 10) }))
        .sort((a, b) => b.weight - a.weight)
        .slice(0, 5),
      preferredAuthors: Object.entries(authorCount)
        .map(([author, count]) => ({ author, weight: Math.min(count / 3, 10) }))
        .sort((a, b) => b.weight - a.weight)
        .slice(0, 5),
      preferredTags: []
    };
  }
}

module.exports = RecommendationService;
