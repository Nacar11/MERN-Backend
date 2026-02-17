const Comment = require('../models/commentModel');
const Post = require('../models/postModel');
const { NotFoundError, ValidationError, AuthorizationError } = require('../utils/errors');
const mongoose = require('mongoose');

/**
 * Comment Service
 * Handles comment CRUD and pagination
 */
class CommentService {
    /**
     * Create a comment on a post
     * @param {string} userId - Authenticated user's ID
     * @param {string} postId - Post to comment on
     * @param {string} content - Comment text
     * @returns {Promise<Object>} The created comment (populated with user)
     * @throws {ValidationError} If content is missing or post ID is invalid
     * @throws {NotFoundError} If post doesn't exist
     */
    static async createComment(userId, postId, content) {
        if (!mongoose.Types.ObjectId.isValid(postId)) {
            throw new ValidationError('Invalid post ID format');
        }

        if (!content || content.trim().length === 0) {
            throw new ValidationError('Comment content is required');
        }

        if (content.trim().length > 2000) {
            throw new ValidationError('Comment must be 2000 characters or less');
        }

        const post = await Post.findById(postId);
        if (!post) {
            throw new NotFoundError('Post');
        }

        const comment = await Comment.create({
            content: content.trim(),
            user: userId,
            post: postId,
        });

        const populatedComment = await Comment.findById(comment._id)
            .populate('user', 'email firstName lastName avatar');

        return populatedComment;
    }

    /**
     * Get comments for a post (paginated, newest first)
     * @param {string} postId - Post ID
     * @param {number} page - Page number
     * @param {number} limit - Items per page
     * @returns {Promise<Object>} { comments, pagination }
     */
    static async getComments(postId, page = 1, limit = 20) {
        if (!mongoose.Types.ObjectId.isValid(postId)) {
            throw new ValidationError('Invalid post ID format');
        }

        const skip = (page - 1) * limit;

        const [comments, total] = await Promise.all([
            Comment.find({ post: postId })
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .populate('user', 'email firstName lastName avatar')
                .lean(),
            Comment.countDocuments({ post: postId }),
        ]);

        return {
            comments,
            pagination: { page, limit, total, pages: Math.ceil(total / limit) },
        };
    }

    /**
     * Update a comment (owner-only)
     * @param {string} commentId - Comment ID
     * @param {string} userId - Authenticated user's ID
     * @param {string} content - New content
     * @returns {Promise<Object>} Updated comment
     * @throws {NotFoundError} If comment doesn't exist
     * @throws {AuthorizationError} If user doesn't own the comment
     */
    static async updateComment(commentId, userId, content) {
        if (!mongoose.Types.ObjectId.isValid(commentId)) {
            throw new ValidationError('Invalid comment ID format');
        }

        if (!content || content.trim().length === 0) {
            throw new ValidationError('Comment content is required');
        }

        if (content.trim().length > 2000) {
            throw new ValidationError('Comment must be 2000 characters or less');
        }

        const comment = await Comment.findById(commentId);
        if (!comment) {
            throw new NotFoundError('Comment');
        }

        if (comment.user.toString() !== userId.toString()) {
            throw new AuthorizationError('You can only edit your own comments');
        }

        comment.content = content.trim();
        await comment.save();

        const updatedComment = await Comment.findById(commentId)
            .populate('user', 'email firstName lastName avatar');

        return updatedComment;
    }

    /**
     * Delete a comment (owner-only)
     * @param {string} commentId - Comment ID
     * @param {string} userId - Authenticated user's ID
     * @returns {Promise<Object>} Success message
     * @throws {NotFoundError} If comment doesn't exist
     * @throws {AuthorizationError} If user doesn't own the comment
     */
    static async deleteComment(commentId, userId) {
        if (!mongoose.Types.ObjectId.isValid(commentId)) {
            throw new ValidationError('Invalid comment ID format');
        }

        const comment = await Comment.findById(commentId);
        if (!comment) {
            throw new NotFoundError('Comment');
        }

        if (comment.user.toString() !== userId.toString()) {
            throw new AuthorizationError('You can only delete your own comments');
        }

        await Comment.findByIdAndDelete(commentId);
        return { message: 'Comment deleted successfully' };
    }

    /**
     * Get comment count for a post
     * @param {string} postId - Post ID
     * @returns {Promise<number>} Comment count
     */
    static async getCommentCount(postId) {
        return Comment.countDocuments({ post: postId });
    }

    /**
     * Get batch comment counts for multiple posts (feed optimization)
     * @param {string[]} postIds - Array of post IDs
     * @returns {Promise<Object>} Map of postId → count
     */
    static async getBatchCommentCounts(postIds) {
        const validIds = postIds.filter(id => mongoose.Types.ObjectId.isValid(id));

        const counts = await Comment.aggregate([
            { $match: { post: { $in: validIds.map(id => new mongoose.Types.ObjectId(id)) } } },
            { $group: { _id: '$post', count: { $sum: 1 } } },
        ]);

        const result = {};
        validIds.forEach(id => { result[id] = 0; });
        counts.forEach(c => { result[c._id.toString()] = c.count; });

        return result;
    }
}

module.exports = CommentService;
