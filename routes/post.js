const express = require('express');
const mongoose = require('mongoose');
const PostService = require('../services/postService');
const { authenticate } = require('../middlewares/auth');
const { validatePagination } = require('../middlewares/validate');
const asyncHandler = require('../utils/asyncHandler');
const ApiResponse = require('../utils/response');
const upload = require('../middlewares/upload');
const { getGridFS } = require('../config/gridfs');
const { uploadMultipleToGridFS } = require('../utils/fileUpload');
const { NotFoundError, ValidationError } = require('../utils/errors');
const FollowService = require('../services/followService');
const LikeService = require('../services/likeService');
const CommentService = require('../services/commentService');

const router = express.Router();

/**
 * @swagger
 * /api/posts/all:
 *   get:
 *     summary: Get all posts (paginated, newest first)
 *     tags: [Posts]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *         description: Page number
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 10
 *         description: Posts per page (max 100)
 *     responses:
 *       200:
 *         description: Posts retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: success
 *                 data:
 *                   type: object
 *                   properties:
 *                     posts:
 *                       type: array
 *                       items:
 *                         $ref: '#/components/schemas/Post'
 *                     pagination:
 *                       $ref: '#/components/schemas/PaginationMeta'
 *       401:
 *         description: Not authenticated
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ApiError'
 *
 * @route   GET /api/posts/all
 * @desc    Get all posts with pagination
 * @access  Private (requires authentication)
 */
router.get('/all', authenticate, validatePagination, asyncHandler(async (req, res) => {
  const { page, limit } = req.pagination || { page: 1, limit: 10 };
  const result = await PostService.getAllPosts(page, limit);
  ApiResponse.success(res, result, 'Posts retrieved successfully');
}));

/**
 * @swagger
 * /api/posts/feed:
 *   get:
 *     summary: Get personalized feed (followed users' posts first, then others)
 *     tags: [Posts]
 *     security:
 *       - bearerAuth: []
 *     parameters:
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
 *         description: Feed retrieved successfully
 *
 * @route   GET /api/posts/feed
 * @desc    Get personalized feed — followed users' posts prioritized
 * @access  Private
 */
router.get('/feed', authenticate, validatePagination, asyncHandler(async (req, res) => {
  const { page, limit } = req.pagination || { page: 1, limit: 10 };
  const followingIds = await FollowService.getFollowingIds(req.user._id);
  const result = await PostService.getFeed(req.user._id, followingIds, page, limit);
  ApiResponse.success(res, result, 'Feed retrieved successfully');
}));

/**
 * @swagger
 * /api/posts/user/{userId}:
 *   get:
 *     summary: Get posts by a specific user (paginated)
 *     tags: [Posts]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema:
 *           type: string
 *         description: User ObjectId
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *         description: Page number
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 10
 *         description: Posts per page
 *     responses:
 *       200:
 *         description: User posts retrieved successfully
 *       404:
 *         description: User not found
 *
 * @route   GET /api/posts/user/:userId
 * @desc    Get posts by user ID (paginated)
 * @access  Private
 */
router.get('/user/:userId', authenticate, validatePagination, asyncHandler(async (req, res) => {
  const { page, limit } = req.pagination || { page: 1, limit: 10 };
  const userId = req.params.userId;
  const result = await PostService.getPostsByUser(userId, page, limit);
  ApiResponse.success(res, result, 'User posts retrieved successfully');
}));

/**
 * @swagger
 * /api/posts/search:
 *   get:
 *     summary: Search posts by title and content
 *     tags: [Posts]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: q
 *         required: true
 *         schema:
 *           type: string
 *         description: Search query (min 2 chars)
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
 * @route   GET /api/posts/search
 * @desc    Search posts by title and content
 * @access  Private
 */
router.get('/search', authenticate, validatePagination, asyncHandler(async (req, res) => {
  const { page, limit } = req.pagination || { page: 1, limit: 10 };
  const result = await PostService.searchPosts(req.query.q, page, limit);
  ApiResponse.success(res, result, 'Search results retrieved');
}));

/**
 * @swagger
 * /api/posts/batch/engagement:
 *   post:
 *     summary: Get batch like statuses and comment counts for multiple posts (feed optimization)
 *     tags: [Posts]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [postIds]
 *             properties:
 *               postIds:
 *                 type: array
 *                 items:
 *                   type: string
 *                 example: ["507f1f77bcf86cd799439011"]
 *     responses:
 *       200:
 *         description: Engagement data for requested posts
 *
 * @route   POST /api/posts/batch/engagement
 * @desc    Batch fetch like/comment status for multiple posts
 * @access  Private
 */
router.post('/batch/engagement', authenticate, asyncHandler(async (req, res) => {
  const { postIds } = req.body;
  if (!postIds || !Array.isArray(postIds)) {
    throw new ValidationError('postIds array is required');
  }
  const [likes, comments] = await Promise.all([
    LikeService.getBatchLikeStatus(req.user._id, postIds),
    CommentService.getBatchCommentCounts(postIds),
  ]);
  const engagement = {};
  postIds.forEach(id => {
    engagement[id] = {
      ...(likes[id] || { liked: false, likesCount: 0 }),
      commentsCount: comments[id] || 0,
    };
  });
  ApiResponse.success(res, { engagement }, 'Engagement data retrieved');
}));

/**
 * @swagger
 * /api/posts/image/{filename}:
 *   get:
 *     summary: Get image by filename (streamed from GridFS)
 *     tags: [Images]
 *     security: []
 *     parameters:
 *       - in: path
 *         name: filename
 *         required: true
 *         schema:
 *           type: string
 *         description: Image filename (e.g. abc123def456.jpg)
 *     responses:
 *       200:
 *         description: Image binary stream
 *         content:
 *           image/jpeg:
 *             schema:
 *               type: string
 *               format: binary
 *           image/png:
 *             schema:
 *               type: string
 *               format: binary
 *       404:
 *         description: Image not found
 *
 * @route   GET /api/posts/image/:filename
 * @desc    Get image file by filename (streamed from GridFS)
 * @access  Public
 */
router.get('/image/:filename', asyncHandler(async (req, res) => {
  const { gridfsBucket } = getGridFS();

  const files = await gridfsBucket.find({ filename: req.params.filename }).toArray();

  if (!files || files.length === 0) {
    throw new NotFoundError('Image');
  }

  const file = files[0];
  const contentType = file.metadata?.contentType || file.contentType || 'image/jpeg';

  if (!contentType.startsWith('image/')) {
    throw new NotFoundError('Image');
  }

  // Set proper headers for image streaming
  res.set('Content-Type', contentType);
  res.set('Content-Disposition', `inline; filename="${file.metadata?.originalName || file.filename}"`);
  res.set('Cache-Control', 'public, max-age=31536000'); // Cache for 1 year

  const downloadStream = gridfsBucket.openDownloadStreamByName(req.params.filename);

  downloadStream.on('error', () => {
    if (!res.headersSent) {
      throw new NotFoundError('Image');
    }
  });

  downloadStream.pipe(res);
}));

/**
 * @swagger
 * /api/posts/image/id/{id}:
 *   get:
 *     summary: Get image by file ObjectId (streamed from GridFS)
 *     tags: [Images]
 *     security: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: GridFS file ObjectId
 *     responses:
 *       200:
 *         description: Image binary stream
 *         content:
 *           image/jpeg:
 *             schema:
 *               type: string
 *               format: binary
 *       400:
 *         description: Invalid file ID format
 *       404:
 *         description: Image not found
 *
 * @route   GET /api/posts/image/id/:id
 * @desc    Get image file by file ID (streamed from GridFS)
 * @access  Public
 */
router.get('/image/id/:id', asyncHandler(async (req, res) => {
  const { gridfsBucket } = getGridFS();

  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    throw new ValidationError('Invalid file ID');
  }

  const fileId = new mongoose.Types.ObjectId(req.params.id);
  const files = await gridfsBucket.find({ _id: fileId }).toArray();

  if (!files || files.length === 0) {
    throw new NotFoundError('Image');
  }

  const file = files[0];
  const contentType = file.metadata?.contentType || file.contentType || 'image/jpeg';

  // Set proper headers for image streaming
  res.set('Content-Type', contentType);
  res.set('Content-Disposition', `inline; filename="${file.metadata?.originalName || file.filename}"`);
  res.set('Cache-Control', 'public, max-age=31536000');

  const downloadStream = gridfsBucket.openDownloadStream(fileId);

  downloadStream.on('error', () => {
    if (!res.headersSent) {
      throw new NotFoundError('Image');
    }
  });

  downloadStream.pipe(res);
}));

/**
 * @swagger
 * /api/posts/{id}:
 *   get:
 *     summary: Get a single post by ID
 *     tags: [Posts]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Post ObjectId
 *     responses:
 *       200:
 *         description: Post retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: success
 *                 data:
 *                   type: object
 *                   properties:
 *                     post:
 *                       $ref: '#/components/schemas/Post'
 *       400:
 *         description: Invalid post ID format
 *       401:
 *         description: Not authenticated
 *       404:
 *         description: Post not found
 *
 * @route   GET /api/posts/:id
 * @desc    Get single post by ID
 * @access  Private (requires authentication)
 */
router.get('/:id', authenticate, asyncHandler(async (req, res) => {
  const post = await PostService.getPostById(req.params.id);
  ApiResponse.success(res, { post }, 'Post retrieved successfully');
}));

/**
 * @swagger
 * /api/posts:
 *   get:
 *     summary: Get posts by the logged-in user (paginated)
 *     tags: [Posts]
 *     security:
 *       - bearerAuth: []
 *     parameters:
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
 *         description: User posts retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: success
 *                 data:
 *                   type: object
 *                   properties:
 *                     posts:
 *                       type: array
 *                       items:
 *                         $ref: '#/components/schemas/Post'
 *                     pagination:
 *                       $ref: '#/components/schemas/PaginationMeta'
 *       401:
 *         description: Not authenticated
 *
 * @route   GET /api/posts
 * @desc    Get posts by logged-in user
 * @access  Private (requires authentication)
 */
router.get('/', authenticate, validatePagination, asyncHandler(async (req, res) => {
  const { page, limit } = req.pagination || { page: 1, limit: 10 };
  const result = await PostService.getPostsByUser(req.user._id, page, limit);
  ApiResponse.success(res, result, 'User posts retrieved successfully');
}));

/**
 * @swagger
 * /api/posts:
 *   post:
 *     summary: Create a new post (with optional images)
 *     tags: [Posts]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [title, content]
 *             properties:
 *               title:
 *                 type: string
 *                 minLength: 3
 *                 example: My First Post
 *               content:
 *                 type: string
 *                 minLength: 10
 *                 example: This is the content of my first post on Social.
 *               images:
 *                 type: array
 *                 items:
 *                   type: string
 *                   format: binary
 *                 description: Up to 5 image files (jpeg, png, gif, webp). Max 5MB each.
 *     responses:
 *       201:
 *         description: Post created successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: success
 *                 data:
 *                   type: object
 *                   properties:
 *                     post:
 *                       $ref: '#/components/schemas/Post'
 *       400:
 *         description: Validation error (missing title/content, too short, invalid image)
 *       401:
 *         description: Not authenticated
 *
 * @route   POST /api/posts
 * @desc    Create a new post (with optional multiple images)
 * @access  Private (requires authentication)
 */
router.post('/', authenticate, upload.array('images', 5), asyncHandler(async (req, res) => {
  const uploadedFiles = await uploadMultipleToGridFS(req.files, req.user._id);
  const post = await PostService.createPost(req.body, req.user._id, uploadedFiles);
  ApiResponse.created(res, { post }, 'Post created successfully');
}));

/**
 * @swagger
 * /api/posts/{id}:
 *   patch:
 *     summary: Update a post (title/content, owner-only)
 *     tags: [Posts]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Post ObjectId
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               title:
 *                 type: string
 *                 minLength: 3
 *                 example: Updated Title
 *               content:
 *                 type: string
 *                 minLength: 10
 *                 example: Updated content for the post with more details.
 *     responses:
 *       200:
 *         description: Post updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: success
 *                 data:
 *                   type: object
 *                   properties:
 *                     post:
 *                       $ref: '#/components/schemas/Post'
 *       400:
 *         description: Invalid ID or validation error
 *       401:
 *         description: Not authenticated
 *       403:
 *         description: Not the post owner
 *       404:
 *         description: Post not found
 *
 * @route   PATCH /api/posts/:id
 * @desc    Update a post (title/content, owner-only)
 * @access  Private (requires authentication)
 */
router.patch('/:id', authenticate, asyncHandler(async (req, res) => {
  const post = await PostService.updatePost(req.params.id, req.body, req.user._id);
  ApiResponse.success(res, { post }, 'Post updated successfully');
}));

/**
 * @swagger
 * /api/posts/{id}:
 *   delete:
 *     summary: Delete a post and its images (owner-only)
 *     tags: [Posts]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Post ObjectId
 *     responses:
 *       200:
 *         description: Post deleted successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: success
 *                 message:
 *                   type: string
 *                   example: Post deleted successfully
 *       400:
 *         description: Invalid post ID
 *       401:
 *         description: Not authenticated
 *       403:
 *         description: Not the post owner
 *       404:
 *         description: Post not found
 *
 * @route   DELETE /api/posts/:id
 * @desc    Delete a post and associated images (owner-only)
 * @access  Private (requires authentication)
 */
router.delete('/:id', authenticate, asyncHandler(async (req, res) => {
  const result = await PostService.deletePost(req.params.id, req.user._id);
  ApiResponse.success(res, result, 'Post deleted successfully');
}));

module.exports = router;
