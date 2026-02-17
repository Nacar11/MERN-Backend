const mongoose = require('mongoose');

const Schema = mongoose.Schema;

const postSchema = new Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
    },
    content: {
      type: String,
      required: true,
      trim: true,
      minlength: 10,
    },
    user_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    images: [{
      fileId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'uploads.files',
      },
      filename: String,
      contentType: String,
      size: Number,
    }],
  },
  { timestamps: true }
);

// Text index for future search functionality
postSchema.index({ title: 'text', content: 'text' });

// Compound index for user-specific queries sorted by date
postSchema.index({ user_id: 1, createdAt: -1 });

// Virtual for future like counts (will work when Like model is created)
postSchema.virtual('likesCount', {
  ref: 'Like',
  localField: '_id',
  foreignField: 'post',
  count: true,
});

// Virtual for future comment counts (will work when Comment model is created)
postSchema.virtual('commentsCount', {
  ref: 'Comment',
  localField: '_id',
  foreignField: 'post',
  count: true,
});

// Enable virtuals in JSON and Object output
postSchema.set('toJSON', { virtuals: true });
postSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('Post', postSchema);
