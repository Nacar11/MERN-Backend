const User = require('../models/userModel');
const { NotFoundError, ValidationError } = require('../utils/errors');
const mongoose = require('mongoose');

/**
 * User Service
 * Handles user profile operations (separate from auth)
 */
class UserService {
    /**
     * Get a user's public profile by ID
     * @param {string} userId - User's MongoDB ObjectId
     * @returns {Promise<Object>} Public profile data (no password)
     * @throws {ValidationError} If ID format is invalid
     * @throws {NotFoundError} If user doesn't exist
     */
    static async getUserProfile(userId) {
        if (!mongoose.Types.ObjectId.isValid(userId)) {
            throw new ValidationError('Invalid user ID format');
        }

        const user = await User.findById(userId).select('-password -googleId -__v');
        if (!user) {
            throw new NotFoundError('User');
        }

        return user;
    }

    /**
     * Update current user's profile
     * @param {string} userId - Authenticated user's ID
     * @param {Object} updateData - { firstName?, lastName?, bio? }
     * @returns {Promise<Object>} Updated user document
     * @throws {ValidationError} If invalid fields or values
     */
    static async updateProfile(userId, updateData) {
        const allowedFields = ['firstName', 'lastName', 'bio'];
        const updates = {};

        for (const field of allowedFields) {
            if (updateData[field] !== undefined) {
                if (typeof updateData[field] === 'string') {
                    updates[field] = updateData[field].trim();
                } else if (updateData[field] === null) {
                    updates[field] = null;
                }
            }
        }

        if (Object.keys(updates).length === 0) {
            throw new ValidationError('No valid fields to update');
        }

        // Validate bio length
        if (updates.bio && updates.bio.length > 500) {
            throw new ValidationError('Bio must be 500 characters or less');
        }

        // Validate name lengths
        if (updates.firstName && updates.firstName.length > 50) {
            throw new ValidationError('First name must be 50 characters or less');
        }
        if (updates.lastName && updates.lastName.length > 50) {
            throw new ValidationError('Last name must be 50 characters or less');
        }

        const updatedUser = await User.findByIdAndUpdate(
            userId,
            updates,
            { new: true, runValidators: true }
        );

        if (!updatedUser) {
            throw new NotFoundError('User');
        }

        return updatedUser;
    }

    /**
     * Update user avatar (filename from GridFS)
     * @param {string} userId - Authenticated user's ID
     * @param {string} avatarFilename - GridFS filename for the avatar image
     * @returns {Promise<Object>} Updated user document
     */
    static async updateAvatar(userId, avatarFilename) {
        const updatedUser = await User.findByIdAndUpdate(
            userId,
            { avatar: avatarFilename },
            { new: true }
        );

        if (!updatedUser) {
            throw new NotFoundError('User');
        }

        return updatedUser;
    }

    /**
     * Search users by email or name
     * @param {string} query - Search query
     * @param {number} page - Page number
     * @param {number} limit - Items per page
     * @returns {Promise<Object>} { users, pagination }
     */
    static async searchUsers(query, page = 1, limit = 10) {
        if (!query || query.trim().length < 2) {
            throw new ValidationError('Search query must be at least 2 characters');
        }

        const skip = (page - 1) * limit;
        const regex = new RegExp(query.trim(), 'i');

        const filter = {
            $or: [
                { email: regex },
                { firstName: regex },
                { lastName: regex },
            ],
        };

        const [users, total] = await Promise.all([
            User.find(filter)
                .select('-password -googleId -__v')
                .skip(skip)
                .limit(limit)
                .lean(),
            User.countDocuments(filter),
        ]);

        return {
            users,
            pagination: { page, limit, total, pages: Math.ceil(total / limit) },
        };
    }
    /**
     * Get suggested users (people the current user doesn't follow)
     * @param {string} currentUserId - The authenticated user's ID
     * @param {number} limit - Max number of suggestions
     * @returns {Promise<Array>} List of suggested user profiles
     */
    static async getSuggestedUsers(currentUserId, limit = 10) {
        const Follow = require('../models/followModel');

        // Get IDs of users the current user already follows
        const following = await Follow.find({ follower: currentUserId }).select('following').lean();
        const followingIds = following.map(f => f.following);

        // Exclude self and already-followed users
        const excludeIds = [currentUserId, ...followingIds];

        const suggestedUsers = await User.find({
            _id: { $nin: excludeIds }
        })
            .select('email firstName lastName avatar bio')
            .limit(limit)
            .sort({ createdAt: -1 })
            .lean();

        return suggestedUsers;
    }
}

module.exports = UserService;
