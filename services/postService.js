const Post = require('../models/postModel');
const { NotFoundError, ValidationError, AuthorizationError } = require('../utils/errors');
const mongoose = require('mongoose');
const { getGridFS } = require('../config/gridfs');
const logger = require('../utils/logger');

/**
 * Post Service
 * Handles all post-related business logic including CRUD, pagination, and GridFS image management
 */
class PostService {
  /**
   * Validate MongoDB ObjectId format
   * @param {string} id - String to validate as ObjectId
   * @throws {ValidationError} If the ID format is invalid
   */
  static validateObjectId(id) {
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new ValidationError('Invalid post ID format');
    }
  }

  /**
   * Get all posts with pagination (sorted newest first)
   * @param {number} page - Page number (1-indexed)
   * @param {number} limit - Number of posts per page
   * @returns {Promise<Object>} { posts, pagination: { page, limit, total, pages } }
   */
  static async getAllPosts(page = 1, limit = 10) {
    const skip = (page - 1) * limit;

    const [posts, total] = await Promise.all([
      Post.find({})
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('user_id', 'email firstName lastName avatar')
        .lean(),
      Post.countDocuments(),
    ]);

    return {
      posts,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Get posts by a specific user with pagination
   * @param {string} userId - The user's MongoDB ObjectId
   * @param {number} page - Page number (1-indexed)
   * @param {number} limit - Number of posts per page
   * @returns {Promise<Object>} { posts, pagination: { page, limit, total, pages } }
   */
  static async getPostsByUser(userId, page = 1, limit = 10) {
    const skip = (page - 1) * limit;

    const [posts, total] = await Promise.all([
      Post.find({ user_id: userId })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('user_id', 'email firstName lastName avatar')
        .lean(),
      Post.countDocuments({ user_id: userId }),
    ]);

    return {
      posts,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Get a single post by its ID
   * @param {string} postId - MongoDB ObjectId string
   * @returns {Promise<Object>} The post document with populated user data
   * @throws {ValidationError} If ID format is invalid
   * @throws {NotFoundError} If post does not exist
   */
  static async getPostById(postId) {
    PostService.validateObjectId(postId);

    const post = await Post.findById(postId)
      .populate('user_id', 'email firstName lastName avatar');

    if (!post) {
      throw new NotFoundError('Post');
    }

    return post;
  }

  /**
   * Create a new post with optional image attachments
   * @param {Object} postData - Post data { title, content }
   * @param {string} userId - The authenticated user's MongoDB ObjectId
   * @param {Array} files - Array of uploaded file objects from GridFS
   * @returns {Promise<Object>} The created post document with populated user
   * @throws {ValidationError} If title or content are missing or too short
   */
  static async createPost(postData, userId, files = []) {
    const { title, content } = postData;

    if (!title || !content) {
      throw new ValidationError('Title and content are required');
    }

    if (title.trim().length < 3) {
      throw new ValidationError('Title must be at least 3 characters long');
    }

    if (content.trim().length < 10) {
      throw new ValidationError('Content must be at least 10 characters long');
    }

    const postPayload = {
      title: title.trim(),
      content: content.trim(),
      user_id: userId,
    };

    // Add images data if files were uploaded
    if (files && files.length > 0) {
      postPayload.images = files.map(file => ({
        fileId: file.id,
        filename: file.filename,
        contentType: file.contentType,
        size: file.size,
      }));
    }

    const post = await Post.create(postPayload);

    // Return populated post for consistent response shape
    const populatedPost = await Post.findById(post._id)
      .populate('user_id', 'email firstName lastName avatar');

    return populatedPost;
  }

  /**
   * Update a post (title and/or content, owner-only)
   * @param {string} postId - MongoDB ObjectId string
   * @param {Object} updateData - Fields to update { title?, content? }
   * @param {string} userId - The authenticated user's MongoDB ObjectId
   * @returns {Promise<Object>} The updated post document with populated user
   * @throws {ValidationError} If ID is invalid or update data fails validation
   * @throws {NotFoundError} If post does not exist
   * @throws {AuthorizationError} If user doesn't own the post
   */
  static async updatePost(postId, updateData, userId) {
    PostService.validateObjectId(postId);

    const post = await Post.findById(postId);

    if (!post) {
      throw new NotFoundError('Post');
    }

    // Check ownership
    if (post.user_id.toString() !== userId.toString()) {
      throw new AuthorizationError('You can only update your own posts');
    }

    // Validate update data
    if (updateData.title && updateData.title.trim().length < 3) {
      throw new ValidationError('Title must be at least 3 characters long');
    }

    if (updateData.content && updateData.content.trim().length < 10) {
      throw new ValidationError('Content must be at least 10 characters long');
    }

    // Only allow updating specific fields
    const allowedUpdates = ['title', 'content'];
    const updates = {};

    allowedUpdates.forEach((field) => {
      if (updateData[field] !== undefined) {
        updates[field] = updateData[field].trim();
      }
    });

    const updatedPost = await Post.findByIdAndUpdate(
      postId,
      updates,
      { new: true, runValidators: true }
    ).populate('user_id', 'email firstName lastName avatar');

    return updatedPost;
  }

  /**
   * Delete a post and its associated GridFS images (owner-only)
   * @param {string} postId - MongoDB ObjectId string
   * @param {string} userId - The authenticated user's MongoDB ObjectId
   * @returns {Promise<Object>} { message: 'Post deleted successfully' }
   * @throws {ValidationError} If ID is invalid
   * @throws {NotFoundError} If post does not exist
   * @throws {AuthorizationError} If user doesn't own the post
   */
  /**
   * Get a prioritized feed — followed users' posts first, then everyone else
   * @param {string} userId - The authenticated user's ID
   * @param {string[]} followingIds - IDs of users the current user follows
   * @param {number} page - Page number
   * @param {number} limit - Posts per page
   * @returns {Promise<Object>} { posts, pagination }
   */
  static async getFeed(userId, followingIds, page = 1, limit = 10) {
    const skip = (page - 1) * limit;

    if (followingIds.length === 0) {
      // No follows — just return all posts
      return PostService.getAllPosts(page, limit);
    }

    const objectIds = followingIds.map(id => new mongoose.Types.ObjectId(id));

    // Two-tier aggregation: followed users first, then others
    const pipeline = [
      {
        $addFields: {
          isFollowed: { $in: ['$user_id', objectIds] },
          sortPriority: { $cond: [{ $in: ['$user_id', objectIds] }, 0, 1] },
        },
      },
      { $sort: { sortPriority: 1, createdAt: -1 } },
      { $skip: skip },
      { $limit: limit },
      {
        $lookup: {
          from: 'users',
          localField: 'user_id',
          foreignField: '_id',
          as: 'user_id',
          pipeline: [
            { $project: { email: 1, firstName: 1, lastName: 1, avatar: 1 } },
          ],
        },
      },
      { $unwind: '$user_id' },
      { $project: { sortPriority: 0 } },
    ];

    const [posts, total] = await Promise.all([
      Post.aggregate(pipeline),
      Post.countDocuments(),
    ]);

    return {
      posts,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Search posts by title and content using text index
   * @param {string} query - Search query
   * @param {number} page - Page number
   * @param {number} limit - Posts per page
   * @returns {Promise<Object>} { posts, pagination }
   */
  static async searchPosts(query, page = 1, limit = 10) {
    if (!query || query.trim().length < 2) {
      throw new ValidationError('Search query must be at least 2 characters');
    }

    const skip = (page - 1) * limit;

    const [posts, total] = await Promise.all([
      Post.find({ $text: { $search: query.trim() } })
        .sort({ score: { $meta: 'textScore' }, createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('user_id', 'email firstName lastName avatar')
        .lean(),
      Post.countDocuments({ $text: { $search: query.trim() } }),
    ]);

    return {
      posts,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    };
  }

  static async deletePost(postId, userId) {
    PostService.validateObjectId(postId);

    const post = await Post.findById(postId);

    if (!post) {
      throw new NotFoundError('Post');
    }

    // Check ownership
    if (post.user_id.toString() !== userId.toString()) {
      throw new AuthorizationError('You can only delete your own posts');
    }

    // Delete associated images from GridFS if they exist
    if (post.images && post.images.length > 0) {
      try {
        const { gridfsBucket } = getGridFS();
        for (const image of post.images) {
          await gridfsBucket.delete(image.fileId);
          logger.debug(`Deleted image file: ${image.filename}`);
        }
      } catch (error) {
        logger.error('Error deleting images from GridFS', error);
        // Continue with post deletion even if image deletion fails
      }
    }

    await Post.findByIdAndDelete(postId);

    return { message: 'Post deleted successfully' };
  }
}

module.exports = PostService;
