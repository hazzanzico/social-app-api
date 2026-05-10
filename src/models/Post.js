const mongoose = require('mongoose');

const postSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
      maxlength: [200, 'Title cannot exceed 200 characters'],
    },
    content: {
      type: String,
      required: [true, 'Content is required'],
    },
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    tags: [
      {
        type: String,
        trim: true,
        lowercase: true,
      },
    ],
    state: {
      type: String,
      enum: ['draft', 'published'],
      default: 'draft',
    },
    like_count: {
      type: Number,
      default: 0,
    },
    comment_count: {
      type: Number,
      default: 0,
    },
    likes: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Indexes for search and sort performance
postSchema.index({ title: 'text', tags: 'text' });
postSchema.index({ state: 1, createdAt: -1 });
postSchema.index({ author: 1, state: 1 });
postSchema.index({ like_count: -1 });
postSchema.index({ comment_count: -1 });

module.exports = mongoose.model('Post', postSchema);
