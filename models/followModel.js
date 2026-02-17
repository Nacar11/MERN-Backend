const mongoose = require('mongoose');

const Schema = mongoose.Schema;

/**
 * Follow Model — represents a follow relationship between two users
 * follower follows following
 */
const followSchema = new Schema(
    {
        follower: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true,
        },
        following: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true,
        },
    },
    { timestamps: true }
);

// Compound unique index — prevents duplicate follow relationships
followSchema.index({ follower: 1, following: 1 }, { unique: true });

// Index for "who does this user follow?" queries
followSchema.index({ follower: 1 });

// Index for "who follows this user?" queries
followSchema.index({ following: 1 });

module.exports = mongoose.model('Follow', followSchema);
