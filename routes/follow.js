const express = require('express');
const FollowService = require('../services/followService');
const { authenticate } = require('../middlewares/auth');
const { validatePagination } = require('../middlewares/validate');
const asyncHandler = require('../utils/asyncHandler');
const ApiResponse = require('../utils/response');

const router = express.Router();

/**
 * @swagger
 * /api/users/{id}/follow:
 *   post:
 *     summary: Follow a user
 *     tags: [Follow]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: User ID to follow
 *     responses:
 *       201:
 *         description: Followed successfully
 *       400:
 *         description: Cannot follow yourself or invalid ID
 *       404:
 *         description: User not found
 *       409:
 *         description: Already following this user
 *
 * @route   POST /api/users/:id/follow
 * @desc    Follow a user
 * @access  Private
 */
router.post('/:id/follow', authenticate, asyncHandler(async (req, res) => {
    const result = await FollowService.followUser(req.user._id, req.params.id);
    ApiResponse.created(res, result, 'User followed successfully');
}));

/**
 * @swagger
 * /api/users/{id}/follow:
 *   delete:
 *     summary: Unfollow a user
 *     tags: [Follow]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: User ID to unfollow
 *     responses:
 *       200:
 *         description: Unfollowed successfully
 *       404:
 *         description: Not following this user
 *
 * @route   DELETE /api/users/:id/follow
 * @desc    Unfollow a user
 * @access  Private
 */
router.delete('/:id/follow', authenticate, asyncHandler(async (req, res) => {
    const result = await FollowService.unfollowUser(req.user._id, req.params.id);
    ApiResponse.success(res, result, 'Unfollowed successfully');
}));

/**
 * @swagger
 * /api/users/{id}/followers:
 *   get:
 *     summary: Get a user's followers (paginated)
 *     tags: [Follow]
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
 *         description: Followers retrieved
 *
 * @route   GET /api/users/:id/followers
 * @desc    Get followers of a user
 * @access  Private
 */
router.get('/:id/followers', authenticate, validatePagination, asyncHandler(async (req, res) => {
    const { page, limit } = req.pagination || { page: 1, limit: 20 };
    const result = await FollowService.getFollowers(req.params.id, page, limit);
    ApiResponse.success(res, result, 'Followers retrieved successfully');
}));

/**
 * @swagger
 * /api/users/{id}/following:
 *   get:
 *     summary: Get users that a user is following (paginated)
 *     tags: [Follow]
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
 *         description: Following list retrieved
 *
 * @route   GET /api/users/:id/following
 * @desc    Get following list of a user
 * @access  Private
 */
router.get('/:id/following', authenticate, validatePagination, asyncHandler(async (req, res) => {
    const { page, limit } = req.pagination || { page: 1, limit: 20 };
    const result = await FollowService.getFollowing(req.params.id, page, limit);
    ApiResponse.success(res, result, 'Following list retrieved successfully');
}));

/**
 * @swagger
 * /api/users/{id}/follow/status:
 *   get:
 *     summary: Check if current user follows a specific user
 *     tags: [Follow]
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
 *         description: Follow status
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 data:
 *                   type: object
 *                   properties:
 *                     isFollowing:
 *                       type: boolean
 *
 * @route   GET /api/users/:id/follow/status
 * @desc    Check follow status
 * @access  Private
 */
router.get('/:id/follow/status', authenticate, asyncHandler(async (req, res) => {
    const isFollowing = await FollowService.isFollowing(req.user._id, req.params.id);
    const counts = await FollowService.getFollowCounts(req.params.id);
    ApiResponse.success(res, { isFollowing, ...counts }, 'Follow status retrieved');
}));

module.exports = router;
