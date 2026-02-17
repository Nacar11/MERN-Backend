const Like = require('../models/likeModel');
const Post = require('../models/postModel');
const { NotFoundError, ConflictError, ValidationError } = require('../utils/errors');
const mongoose = require('mongoose');

/**
 * Like Service
 * Handles like/unlike operations on posts
 */
class LikeService {
    /**
     * Like a post
     * @param {string} userId - Authenticated user's ID
     * @param {string} postId - Post to like
     * @returns {Promise<Object>} { liked: true, likesCount }
     * @throws {ValidationError} If invalid post ID
     * @throws {NotFoundError} If post doesn't exist
     * @throws {ConflictError} If already liked
     */
    static async likePost(userId, postId) {
        if (!mongoose.Types.ObjectId.isValid(postId)) {
            throw new ValidationError('Invalid post ID format');
        }

        const post = await Post.findById(postId);
        if (!post) {
            throw new NotFoundError('Post');
        }

        const existing = await Like.findOne({ user: userId, post: postId });
        if (existing) {
            throw new ConflictError('You have already liked this post');
        }

        await Like.create({ user: userId, post: postId });
        const likesCount = await Like.countDocuments({ post: postId });

        return { liked: true, likesCount };
    }

    /**
     * Unlike a post
     * @param {string} userId - Authenticated user's ID
     * @param {string} postId - Post to unlike
     * @returns {Promise<Object>} { liked: false, likesCount }
     * @throws {NotFoundError} If like doesn't exist
     */
    static async unlikePost(userId, postId) {
        if (!mongoose.Types.ObjectId.isValid(postId)) {
            throw new ValidationError('Invalid post ID format');
        }

        const result = await Like.findOneAndDelete({ user: userId, post: postId });
        if (!result) {
            throw new NotFoundError('Like');
        }

        const likesCount = await Like.countDocuments({ post: postId });

        return { liked: false, likesCount };
    }

    /**
     * Get like status and count for a post
     * @param {string} userId - Authenticated user's ID (to check if liked)
     * @param {string} postId - Post ID
     * @returns {Promise<Object>} { liked: boolean, likesCount: number }
     */
    static async getLikeStatus(userId, postId) {
        if (!mongoose.Types.ObjectId.isValid(postId)) {
            throw new ValidationError('Invalid post ID format');
        }

        const [liked, likesCount] = await Promise.all([
            Like.findOne({ user: userId, post: postId }),
            Like.countDocuments({ post: postId }),
        ]);

        return { liked: !!liked, likesCount };
    }

    /**
     * Get like statuses for multiple posts (batch — for feed optimization)
     * @param {string} userId - Authenticated user's ID
     * @param {string[]} postIds - Array of post IDs
     * @returns {Promise<Object>} Map of postId → { liked, likesCount }
     */
    static async getBatchLikeStatus(userId, postIds) {
        const validIds = postIds.filter(id => mongoose.Types.ObjectId.isValid(id));

        const [userLikes, likeCounts] = await Promise.all([
            Like.find({ user: userId, post: { $in: validIds } }).select('post').lean(),
            Like.aggregate([
                { $match: { post: { $in: validIds.map(id => new mongoose.Types.ObjectId(id)) } } },
                { $group: { _id: '$post', count: { $sum: 1 } } },
            ]),
        ]);

        const likedSet = new Set(userLikes.map(l => l.post.toString()));
        const countMap = {};
        likeCounts.forEach(lc => { countMap[lc._id.toString()] = lc.count; });

        const result = {};
        validIds.forEach(id => {
            result[id] = {
                liked: likedSet.has(id),
                likesCount: countMap[id] || 0,
            };
        });

        return result;
    }
}

module.exports = LikeService;
