const express = require('express');
const LikeService = require('../services/likeService');
const CommentService = require('../services/commentService');
const { authenticate } = require('../middlewares/auth');
const { validatePagination } = require('../middlewares/validate');
const asyncHandler = require('../utils/asyncHandler');
const ApiResponse = require('../utils/response');

const router = express.Router();

// ==================== LIKES ====================

/**
 * @swagger
 * /api/posts/{id}/like:
 *   post:
 *     summary: Like a post
 *     tags: [Likes]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Post ID
 *     responses:
 *       201:
 *         description: Post liked
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 data:
 *                   type: object
 *                   properties:
 *                     liked:
 *                       type: boolean
 *                       example: true
 *                     likesCount:
 *                       type: number
 *                       example: 5
 *       409:
 *         description: Already liked
 *
 * @route   POST /api/posts/:id/like
 * @desc    Like a post
 * @access  Private
 */
router.post('/:id/like', authenticate, asyncHandler(async (req, res) => {
    const result = await LikeService.likePost(req.user._id, req.params.id);
    ApiResponse.created(res, result, 'Post liked');
}));

/**
 * @swagger
 * /api/posts/{id}/like:
 *   delete:
 *     summary: Unlike a post
 *     tags: [Likes]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Post unliked
 *       404:
 *         description: Not liked
 *
 * @route   DELETE /api/posts/:id/like
 * @desc    Unlike a post
 * @access  Private
 */
router.delete('/:id/like', authenticate, asyncHandler(async (req, res) => {
    const result = await LikeService.unlikePost(req.user._id, req.params.id);
    ApiResponse.success(res, result, 'Post unliked');
}));

/**
 * @swagger
 * /api/posts/{id}/like/status:
 *   get:
 *     summary: Get like status and count for a post
 *     tags: [Likes]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Like status
 *
 * @route   GET /api/posts/:id/like/status
 * @desc    Get like status for a post
 * @access  Private
 */
router.get('/:id/like/status', authenticate, asyncHandler(async (req, res) => {
    const result = await LikeService.getLikeStatus(req.user._id, req.params.id);
    ApiResponse.success(res, result, 'Like status retrieved');
}));

// ==================== COMMENTS ====================

/**
 * @swagger
 * /api/posts/{id}/comments:
 *   get:
 *     summary: Get comments for a post (paginated, newest first)
 *     tags: [Comments]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 20
 *     responses:
 *       200:
 *         description: Comments retrieved
 *
 * @route   GET /api/posts/:id/comments
 * @desc    Get comments for a post
 * @access  Private
 */
router.get('/:id/comments', authenticate, validatePagination, asyncHandler(async (req, res) => {
    const { page, limit } = req.pagination || { page: 1, limit: 20 };
    const result = await CommentService.getComments(req.params.id, page, limit);
    ApiResponse.success(res, result, 'Comments retrieved');
}));

/**
 * @swagger
 * /api/posts/{id}/comments:
 *   post:
 *     summary: Add a comment to a post
 *     tags: [Comments]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [content]
 *             properties:
 *               content:
 *                 type: string
 *                 example: Great post!
 *     responses:
 *       201:
 *         description: Comment created
 *       400:
 *         description: Missing content
 *       404:
 *         description: Post not found
 *
 * @route   POST /api/posts/:id/comments
 * @desc    Add a comment to a post
 * @access  Private
 */
router.post('/:id/comments', authenticate, asyncHandler(async (req, res) => {
    const comment = await CommentService.createComment(req.user._id, req.params.id, req.body.content);
    ApiResponse.created(res, { comment }, 'Comment added');
}));

/**
 * @swagger
 * /api/posts/comments/{commentId}:
 *   patch:
 *     summary: Update a comment (owner-only)
 *     tags: [Comments]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: commentId
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [content]
 *             properties:
 *               content:
 *                 type: string
 *     responses:
 *       200:
 *         description: Comment updated
 *       403:
 *         description: Not the comment owner
 *       404:
 *         description: Comment not found
 *
 * @route   PATCH /api/posts/comments/:commentId
 * @desc    Update a comment (owner-only)
 * @access  Private
 */
router.patch('/comments/:commentId', authenticate, asyncHandler(async (req, res) => {
    const comment = await CommentService.updateComment(req.params.commentId, req.user._id, req.body.content);
    ApiResponse.success(res, { comment }, 'Comment updated');
}));

/**
 * @swagger
 * /api/posts/comments/{commentId}:
 *   delete:
 *     summary: Delete a comment (owner-only)
 *     tags: [Comments]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: commentId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Comment deleted
 *       403:
 *         description: Not the comment owner
 *       404:
 *         description: Comment not found
 *
 * @route   DELETE /api/posts/comments/:commentId
 * @desc    Delete a comment (owner-only)
 * @access  Private
 */
router.delete('/comments/:commentId', authenticate, asyncHandler(async (req, res) => {
    const result = await CommentService.deleteComment(req.params.commentId, req.user._id);
    ApiResponse.success(res, result, 'Comment deleted');
}));

module.exports = router;
