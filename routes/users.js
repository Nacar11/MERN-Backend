const express = require('express');
const UserService = require('../services/userService');
const FollowService = require('../services/followService');
const { authenticate } = require('../middlewares/auth');
const { validatePagination } = require('../middlewares/validate');
const asyncHandler = require('../utils/asyncHandler');
const ApiResponse = require('../utils/response');
const upload = require('../middlewares/upload');
const { uploadToGridFS } = require('../utils/fileUpload');

const router = express.Router();

/**
 * @swagger
 * /api/users/search:
 *   get:
 *     summary: Search users by email or name
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: q
 *         required: true
 *         schema:
 *           type: string
 *         description: Search query (min 2 characters)
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 10
 *     responses:
 *       200:
 *         description: Search results
 *       400:
 *         description: Query too short
 *
 * @route   GET /api/users/search
 * @desc    Search users by email or name
 * @access  Private
 */
router.get('/search', authenticate, validatePagination, asyncHandler(async (req, res) => {
    const { page, limit } = req.pagination || { page: 1, limit: 10 };
    const result = await UserService.searchUsers(req.query.q, page, limit);
    ApiResponse.success(res, result, 'Search results retrieved');
}));

/**
 * @swagger
 * /api/users/profile:
 *   patch:
 *     summary: Update current user profile (firstName, lastName, bio)
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               firstName:
 *                 type: string
 *                 example: John
 *               lastName:
 *                 type: string
 *                 example: Doe
 *               bio:
 *                 type: string
 *                 example: Hello, I love Social!
 *     responses:
 *       200:
 *         description: Profile updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 data:
 *                   type: object
 *                   properties:
 *                     user:
 *                       $ref: '#/components/schemas/User'
 *       400:
 *         description: Validation error
 *
 * @route   PATCH /api/users/profile
 * @desc    Update current user's profile
 * @access  Private
 */
router.patch('/profile', authenticate, asyncHandler(async (req, res) => {
    const user = await UserService.updateProfile(req.user._id, req.body);
    ApiResponse.success(res, { user }, 'Profile updated successfully');
}));

/**
 * @swagger
 * /api/users/avatar:
 *   post:
 *     summary: Upload a profile avatar image
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               avatar:
 *                 type: string
 *                 format: binary
 *     responses:
 *       200:
 *         description: Avatar updated successfully
 *
 * @route   POST /api/users/avatar
 * @desc    Upload user avatar
 * @access  Private
 */
router.post('/avatar', authenticate, upload.single('avatar'), asyncHandler(async (req, res) => {
    if (!req.file) {
        const { ValidationError } = require('../utils/errors');
        throw new ValidationError('Avatar image is required');
    }

    const uploadedFile = await uploadToGridFS(req.file, req.user._id);
    const user = await UserService.updateAvatar(req.user._id, uploadedFile.filename);
    ApiResponse.success(res, { user }, 'Avatar updated successfully');
}));

/**
 * @swagger
 * /api/users/suggested:
 *   get:
 *     summary: Get suggested users to follow
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 10
 *     responses:
 *       200:
 *         description: List of suggested users
 *
 * @route   GET /api/users/suggested
 * @desc    Get people-you-may-know suggestions (users not followed)
 * @access  Private
 */
router.get('/suggested', authenticate, asyncHandler(async (req, res) => {
    const limit = parseInt(req.query.limit) || 10;
    const users = await UserService.getSuggestedUsers(req.user._id, limit);
    ApiResponse.success(res, { users }, 'Suggested users retrieved');
}));

/**
 * @swagger
 * /api/users/{id}:
 *   get:
 *     summary: Get a user's public profile
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: User ObjectId
 *     responses:
 *       200:
 *         description: User profile retrieved
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 data:
 *                   type: object
 *                   properties:
 *                     user:
 *                       $ref: '#/components/schemas/User'
 *                     followCounts:
 *                       type: object
 *                       properties:
 *                         followersCount:
 *                           type: number
 *                         followingCount:
 *                           type: number
 *                     isFollowing:
 *                       type: boolean
 *       404:
 *         description: User not found
 *
 * @route   GET /api/users/:id
 * @desc    Get a user's public profile with follow stats
 * @access  Private
 */
router.get('/:id', authenticate, asyncHandler(async (req, res) => {
    const user = await UserService.getUserProfile(req.params.id);
    const [followCounts, isFollowing] = await Promise.all([
        FollowService.getFollowCounts(req.params.id),
        FollowService.isFollowing(req.user._id, req.params.id),
    ]);
    ApiResponse.success(res, { user, ...followCounts, isFollowing }, 'User profile retrieved');
}));

module.exports = router;
