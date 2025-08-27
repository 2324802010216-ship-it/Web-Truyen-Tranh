const { UserFollow, UserActivity, ReadingClub, ClubDiscussion, UserSocialStats } = require('../models/Social');
const User = require('../../models/User');

class SocialService {
  // ===== USER FOLLOWING SYSTEM =====
  
  async followUser(followerId, followingId) {
    try {
      // Không thể follow chính mình
      if (followerId.toString() === followingId.toString()) {
        throw new Error('Không thể follow chính mình');
      }

      // Kiểm tra user tồn tại
      const userToFollow = await User.findById(followingId);
      if (!userToFollow) {
        throw new Error('Người dùng không tồn tại');
      }

      // Kiểm tra đã follow chưa
      const existingFollow = await UserFollow.findOne({
        follower: followerId,
        following: followingId
      });

      if (existingFollow) {
        if (existingFollow.status === 'ACTIVE') {
          throw new Error('Đã follow người dùng này');
        } else {
          // Reactivate follow
          existingFollow.status = 'ACTIVE';
          existingFollow.followedAt = new Date();
          await existingFollow.save();
        }
      } else {
        // Tạo follow mới
        await UserFollow.create({
          follower: followerId,
          following: followingId
        });
      }

      // Cập nhật thống kê
      await Promise.all([
        UserSocialStats.updateFollowStats(followerId, true),
        UserSocialStats.updateFollowerStats(followingId, true)
      ]);

      // Tạo activity
      await UserActivity.createActivity(
        followerId,
        'USER_FOLLOW',
        followingId,
        'User',
        {
          description: `đã follow ${userToFollow.username}`
        },
        'PUBLIC'
      );

      return {
        success: true,
        message: `Đã follow ${userToFollow.username}`
      };

    } catch (error) {
      throw error;
    }
  }

  async unfollowUser(followerId, followingId) {
    try {
      const follow = await UserFollow.findOne({
        follower: followerId,
        following: followingId,
        status: 'ACTIVE'
      });

      if (!follow) {
        throw new Error('Chưa follow người dùng này');
      }

      // Xóa follow
      await UserFollow.deleteOne({ _id: follow._id });

      // Cập nhật thống kê
      await Promise.all([
        UserSocialStats.updateFollowStats(followerId, false),
        UserSocialStats.updateFollowerStats(followingId, false)
      ]);

      const userUnfollowed = await User.findById(followingId);
      return {
        success: true,
        message: `Đã unfollow ${userUnfollowed.username}`
      };

    } catch (error) {
      throw error;
    }
  }

  async getFollowers(userId, options = {}) {
    const { limit = 20, skip = 0, search = '' } = options;
    
    const pipeline = [
      { $match: { following: userId, status: 'ACTIVE' } },
      {
        $lookup: {
          from: 'users',
          localField: 'follower',
          foreignField: '_id',
          as: 'followerInfo'
        }
      },
      { $unwind: '$followerInfo' }
    ];

    if (search) {
      pipeline.push({
        $match: {
          'followerInfo.username': { $regex: search, $options: 'i' }
        }
      });
    }

    pipeline.push(
      { $sort: { followedAt: -1 } },
      { $skip: skip },
      { $limit: limit },
      {
        $project: {
          _id: 1,
          follower: '$followerInfo._id',
          username: '$followerInfo.username',
          avatar: '$followerInfo.avatar',
          followedAt: 1
        }
      }
    );

    const followers = await UserFollow.aggregate(pipeline);
    const total = await UserFollow.countDocuments({ following: userId, status: 'ACTIVE' });

    return { followers, total };
  }

  async getFollowing(userId, options = {}) {
    const { limit = 20, skip = 0, search = '' } = options;
    
    const pipeline = [
      { $match: { follower: userId, status: 'ACTIVE' } },
      {
        $lookup: {
          from: 'users',
          localField: 'following',
          foreignField: '_id',
          as: 'followingInfo'
        }
      },
      { $unwind: '$followingInfo' }
    ];

    if (search) {
      pipeline.push({
        $match: {
          'followingInfo.username': { $regex: search, $options: 'i' }
        }
      });
    }

    pipeline.push(
      { $sort: { followedAt: -1 } },
      { $skip: skip },
      { $limit: limit },
      {
        $project: {
          _id: 1,
          following: '$followingInfo._id',
          username: '$followingInfo.username',
          avatar: '$followingInfo.avatar',
          followedAt: 1
        }
      }
    );

    const following = await UserFollow.aggregate(pipeline);
    const total = await UserFollow.countDocuments({ follower: userId, status: 'ACTIVE' });

    return { following, total };
  }

  async isFollowing(followerId, followingId) {
    return await UserFollow.isFollowing(followerId, followingId);
  }

  // ===== ACTIVITY FEED =====

  async createActivity(userId, activityType, targetId, targetType, metadata = {}) {
    try {
      const activity = await UserActivity.createActivity(
        userId,
        activityType,
        targetId,
        targetType,
        metadata
      );

      // Cập nhật social stats
      await UserSocialStats.updateActivity(userId, activityType);

      return activity;
    } catch (error) {
      throw error;
    }
  }

  async getActivityFeed(userId, options = {}) {
    const { limit = 20, skip = 0 } = options;

    try {
      // Lấy danh sách người đang follow
      const following = await UserFollow.find({
        follower: userId,
        status: 'ACTIVE'
      }).select('following');

      const followingIds = following.map(f => f.following);

      // Lấy activity feed
      const activities = await UserActivity.getActivityFeed(
        userId,
        followingIds,
        limit,
        skip
      );

      return activities;
    } catch (error) {
      throw error;
    }
  }

  async getUserActivities(userId, options = {}) {
    const { limit = 20, skip = 0, types = [] } = options;

    const query = { user: userId };
    if (types.length > 0) {
      query.activityType = { $in: types };
    }

    const activities = await UserActivity.find(query)
      .populate('user', 'username avatar')
      .sort({ createdAt: -1 })
      .limit(limit)
      .skip(skip);

    const total = await UserActivity.countDocuments(query);

    return { activities, total };
  }

  // ===== READING CLUBS =====

  async createClub(creatorId, clubData) {
    try {
      const club = new ReadingClub({
        ...clubData,
        creator: creatorId,
        members: [{
          user: creatorId,
          role: 'ADMIN',
          joinedAt: new Date()
        }],
        stats: { totalMembers: 1 }
      });

      await club.save();

      // Cập nhật user stats
      await UserSocialStats.findOneAndUpdate(
        { user: creatorId },
        { $inc: { clubsJoined: 1 } },
        { upsert: true }
      );

      return club;
    } catch (error) {
      throw error;
    }
  }

  async joinClub(clubId, userId) {
    try {
      const club = await ReadingClub.findById(clubId);
      if (!club) {
        throw new Error('Club không tồn tại');
      }

      await club.addMember(userId);

      // Cập nhật user stats
      await UserSocialStats.findOneAndUpdate(
        { user: userId },
        { $inc: { clubsJoined: 1 } },
        { upsert: true }
      );

      // Tạo activity
      await this.createActivity(
        userId,
        'USER_FOLLOW', // Tạm dùng, có thể tạo CLUB_JOIN
        clubId,
        'ReadingClub',
        {
          title: club.name,
          description: `đã tham gia club ${club.name}`
        }
      );

      return club;
    } catch (error) {
      throw error;
    }
  }

  async leaveClub(clubId, userId) {
    try {
      const club = await ReadingClub.findById(clubId);
      if (!club) {
        throw new Error('Club không tồn tại');
      }

      await club.removeMember(userId);

      // Cập nhật user stats
      await UserSocialStats.findOneAndUpdate(
        { user: userId },
        { $inc: { clubsJoined: -1 } },
        { upsert: true }
      );

      return club;
    } catch (error) {
      throw error;
    }
  }

  async getClubs(options = {}) {
    const { 
      limit = 20, 
      skip = 0, 
      search = '', 
      tags = [], 
      sortBy = 'members' 
    } = options;

    const query = { isPublic: true };

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } }
      ];
    }

    if (tags.length > 0) {
      query.tags = { $in: tags };
    }

    let sortOption = {};
    switch (sortBy) {
      case 'members':
        sortOption = { 'stats.totalMembers': -1 };
        break;
      case 'newest':
        sortOption = { createdAt: -1 };
        break;
      case 'active':
        sortOption = { 'stats.totalDiscussions': -1 };
        break;
      default:
        sortOption = { 'stats.totalMembers': -1 };
    }

    const clubs = await ReadingClub.find(query)
      .populate('creator', 'username avatar')
      .sort(sortOption)
      .limit(limit)
      .skip(skip);

    const total = await ReadingClub.countDocuments(query);

    return { clubs, total };
  }

  async getUserClubs(userId) {
    const clubs = await ReadingClub.find({
      'members.user': userId
    })
    .populate('creator', 'username avatar')
    .sort({ 'members.joinedAt': -1 });

    return clubs;
  }

  // ===== CLUB DISCUSSIONS =====

  async createDiscussion(clubId, userId, discussionData) {
    try {
      const club = await ReadingClub.findById(clubId);
      if (!club) {
        throw new Error('Club không tồn tại');
      }

      if (!club.isMember(userId)) {
        throw new Error('Bạn không phải thành viên của club này');
      }

      const discussion = new ClubDiscussion({
        ...discussionData,
        club: clubId,
        author: userId
      });

      await discussion.save();

      // Cập nhật club stats
      await ReadingClub.findByIdAndUpdate(clubId, {
        $inc: { 'stats.totalDiscussions': 1 }
      });

      // Cập nhật user stats
      await UserSocialStats.findOneAndUpdate(
        { user: userId },
        { $inc: { discussionsStarted: 1 } },
        { upsert: true }
      );

      return discussion;
    } catch (error) {
      throw error;
    }
  }

  async getClubDiscussions(clubId, options = {}) {
    const { limit = 20, skip = 0, type = '', pinned = false } = options;

    const query = { club: clubId };

    if (type) {
      query.discussionType = type;
    }

    let sortOption = {};
    if (pinned) {
      sortOption = { isPinned: -1, createdAt: -1 };
    } else {
      sortOption = { createdAt: -1 };
    }

    const discussions = await ClubDiscussion.find(query)
      .populate('author', 'username avatar')
      .populate('relatedStory', 'title coverImage')
      .sort(sortOption)
      .limit(limit)
      .skip(skip);

    const total = await ClubDiscussion.countDocuments(query);

    return { discussions, total };
  }

  // ===== USER SOCIAL STATS =====

  async getUserSocialStats(userId) {
    let stats = await UserSocialStats.findOne({ user: userId });
    
    if (!stats) {
      // Tạo stats mới nếu chưa có
      stats = new UserSocialStats({ user: userId });
      await stats.save();
    }

    return stats;
  }

  async updateUserSocialStats(userId, updates) {
    return await UserSocialStats.findOneAndUpdate(
      { user: userId },
      updates,
      { new: true, upsert: true }
    );
  }

  // ===== HELPER METHODS =====

  async getSuggestedUsers(userId, limit = 10) {
    try {
      // Lấy danh sách đang follow
      const following = await UserFollow.find({
        follower: userId,
        status: 'ACTIVE'
      }).select('following');

      const followingIds = following.map(f => f.following);
      followingIds.push(userId); // Loại trừ chính mình

      // Tìm users có nhiều follower và chưa follow
      const suggested = await UserSocialStats.find({
        user: { $nin: followingIds },
        followers: { $gte: 1 }
      })
      .populate('user', 'username avatar')
      .sort({ followers: -1 })
      .limit(limit);

      return suggested;
    } catch (error) {
      throw error;
    }
  }

  async getPopularClubs(limit = 10) {
    return await ReadingClub.find({ isPublic: true })
      .populate('creator', 'username avatar')
      .sort({ 'stats.totalMembers': -1 })
      .limit(limit);
  }
}

module.exports = SocialService;



