const mongoose = require('mongoose');

const Schema = mongoose.Schema;

/**
 * Like Model — represents a like on a post by a user
 */
const likeSchema = new Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true,
        },
        post: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Post',
            required: true,
        },
    },
    { timestamps: true }
);

// Compound unique index — one like per user per post
likeSchema.index({ user: 1, post: 1 }, { unique: true });

// Index for counting likes on a post
likeSchema.index({ post: 1 });

module.exports = mongoose.model('Like', likeSchema);
