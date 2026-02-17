const mongoose = require('mongoose');

const Schema = mongoose.Schema;

/**
 * Comment Model — represents a comment on a post
 */
const commentSchema = new Schema(
    {
        content: {
            type: String,
            required: true,
            trim: true,
            minlength: 1,
            maxlength: 2000,
        },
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

// Index for fetching comments on a post, sorted by date
commentSchema.index({ post: 1, createdAt: -1 });

// Index for fetching comments by a user
commentSchema.index({ user: 1 });

module.exports = mongoose.model('Comment', commentSchema);
