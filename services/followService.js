const Follow = require('../models/followModel');
const User = require('../models/userModel');
const { NotFoundError, ConflictError, ValidationError } = require('../utils/errors');
const mongoose = require('mongoose');

/**
 * Follow Service
 * Handles follow/unfollow logic, follower/following queries
 */
class FollowService {
    /**
     * Follow a user
     * @param {string} followerId - The authenticated user's ID (who is following)
     * @param {string} followingId - The target user's ID (who is being followed)
     * @returns {Promise<Object>} The created follow document
     * @throws {ValidationError} If trying to follow yourself
     * @throws {NotFoundError} If target user doesn't exist
     * @throws {ConflictError} If already following
     */
    static async followUser(followerId, followingId) {
        if (followerId.toString() === followingId.toString()) {
            throw new ValidationError('You cannot follow yourself');
        }

        if (!mongoose.Types.ObjectId.isValid(followingId)) {
            throw new ValidationError('Invalid user ID format');
        }

        // Check target user exists
        const targetUser = await User.findById(followingId);
        if (!targetUser) {
            throw new NotFoundError('User');
        }

        // Check if already following
        const existing = await Follow.findOne({ follower: followerId, following: followingId });
        if (existing) {
            throw new ConflictError('You are already following this user');
        }

        const follow = await Follow.create({ follower: followerId, following: followingId });
        return follow;
    }

    /**
     * Unfollow a user
     * @param {string} followerId - The authenticated user's ID
     * @param {string} followingId - The target user's ID to unfollow
     * @returns {Promise<Object>} Success message
     * @throws {NotFoundError} If not currently following the user
     */
    static async unfollowUser(followerId, followingId) {
        if (!mongoose.Types.ObjectId.isValid(followingId)) {
            throw new ValidationError('Invalid user ID format');
        }

        const result = await Follow.findOneAndDelete({ follower: followerId, following: followingId });
        if (!result) {
            throw new NotFoundError('Follow relationship');
        }

        return { message: 'Unfollowed successfully' };
    }

    /**
     * Get followers of a user (paginated)
     * @param {string} userId - User whose followers to fetch
     * @param {number} page - Page number
     * @param {number} limit - Items per page
     * @returns {Promise<Object>} { followers, pagination }
     */
    static async getFollowers(userId, page = 1, limit = 20) {
        if (!mongoose.Types.ObjectId.isValid(userId)) {
            throw new ValidationError('Invalid user ID format');
        }

        const skip = (page - 1) * limit;

        const [followers, total] = await Promise.all([
            Follow.find({ following: userId })
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .populate('follower', 'email firstName lastName avatar bio')
                .lean(),
            Follow.countDocuments({ following: userId }),
        ]);

        return {
            followers: followers.map(f => f.follower),
            pagination: { page, limit, total, pages: Math.ceil(total / limit) },
        };
    }

    /**
     * Get users that a user is following (paginated)
     * @param {string} userId - User whose following list to fetch
     * @param {number} page - Page number
     * @param {number} limit - Items per page
     * @returns {Promise<Object>} { following, pagination }
     */
    static async getFollowing(userId, page = 1, limit = 20) {
        if (!mongoose.Types.ObjectId.isValid(userId)) {
            throw new ValidationError('Invalid user ID format');
        }

        const skip = (page - 1) * limit;

        const [following, total] = await Promise.all([
            Follow.find({ follower: userId })
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .populate('following', 'email firstName lastName avatar bio')
                .lean(),
            Follow.countDocuments({ follower: userId }),
        ]);

        return {
            following: following.map(f => f.following),
            pagination: { page, limit, total, pages: Math.ceil(total / limit) },
        };
    }

    /**
     * Get IDs of users that a user is following
     * @param {string} userId - User ID
     * @returns {Promise<string[]>} Array of ObjectId strings
     */
    static async getFollowingIds(userId) {
        const follows = await Follow.find({ follower: userId }).select('following').lean();
        return follows.map(f => f.following.toString());
    }

    /**
     * Get follow counts for a user
     * @param {string} userId - User ID
     * @returns {Promise<Object>} { followersCount, followingCount }
     */
    static async getFollowCounts(userId) {
        const [followersCount, followingCount] = await Promise.all([
            Follow.countDocuments({ following: userId }),
            Follow.countDocuments({ follower: userId }),
        ]);

        return { followersCount, followingCount };
    }

    /**
     * Check if a user is following another user
     * @param {string} followerId - Potential follower
     * @param {string} followingId - Potential followed user
     * @returns {Promise<boolean>}
     */
    static async isFollowing(followerId, followingId) {
        const follow = await Follow.findOne({ follower: followerId, following: followingId });
        return !!follow;
    }
}

module.exports = FollowService;
