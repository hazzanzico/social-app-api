const { validationResult } = require('express-validator');
const Post = require('../models/Post');
const User = require('../models/User');

// GET /api/posts  — public, paginated, searchable, sortable
const getAllPublishedPosts = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.max(1, Math.min(100, parseInt(req.query.limit) || 20));
    const skip = (page - 1) * limit;

    const query = { state: 'published' };

    // Search by title or tags (text index), or by author username
    if (req.query.search) {
      const search = req.query.search.trim();
      // Try to find matching authors
      const authors = await User.find({
        username: { $regex: search, $options: 'i' },
      }).select('_id');
      const authorIds = authors.map((a) => a._id);

      query.$or = [
        { title: { $regex: search, $options: 'i' } },
        { tags: { $regex: search, $options: 'i' } },
        ...(authorIds.length ? [{ author: { $in: authorIds } }] : []),
      ];
    }

    // Build sort
    const sortMap = {
      like_count: { like_count: -1 },
      comment_count: { comment_count: -1 },
      timestamp: { createdAt: -1 },
      oldest: { createdAt: 1 },
    };
    const sort = sortMap[req.query.order_by] || { createdAt: -1 };

    const [posts, total] = await Promise.all([
      Post.find(query)
        .populate('author', 'first_name last_name username profile_picture')
        .sort(sort)
        .skip(skip)
        .limit(limit),
      Post.countDocuments(query),
    ]);

    res.status(200).json({
      success: true,
      data: {
        posts,
        pagination: {
          total,
          page,
          limit,
          pages: Math.ceil(total / limit),
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/posts/:id  — public
const getSinglePost = async (req, res, next) => {
  try {
    const post = await Post.findOne({ _id: req.params.id, state: 'published' }).populate(
      'author',
      'first_name last_name username bio profile_picture followers following'
    );

    if (!post) {
      return res.status(404).json({ success: false, message: 'Post not found.' });
    }

    res.status(200).json({ success: true, data: { post } });
  } catch (error) {
    next(error);
  }
};

// POST /api/posts  — authenticated
const createPost = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }

    const { title, content, tags } = req.body;
    const post = await Post.create({
      title,
      content,
      tags: tags || [],
      author: req.user._id,
      state: 'draft',
    });

    res.status(201).json({
      success: true,
      message: 'Post created as draft.',
      data: { post },
    });
  } catch (error) {
    next(error);
  }
};

// PATCH /api/posts/:id  — owner only
const updatePost = async (req, res, next) => {
  try {
    const post = await Post.findById(req.params.id);

    if (!post) {
      return res.status(404).json({ success: false, message: 'Post not found.' });
    }

    if (post.author.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Not authorised to edit this post.' });
    }

    const allowed = ['title', 'content', 'tags', 'state'];
    allowed.forEach((field) => {
      if (req.body[field] !== undefined) post[field] = req.body[field];
    });

    // Validate state transition
    if (req.body.state && !['draft', 'published'].includes(req.body.state)) {
      return res.status(400).json({ success: false, message: 'Invalid state. Use draft or published.' });
    }

    await post.save();

    res.status(200).json({ success: true, message: 'Post updated.', data: { post } });
  } catch (error) {
    next(error);
  }
};

// DELETE /api/posts/:id  — owner only
const deletePost = async (req, res, next) => {
  try {
    const post = await Post.findById(req.params.id);

    if (!post) {
      return res.status(404).json({ success: false, message: 'Post not found.' });
    }

    if (post.author.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Not authorised to delete this post.' });
    }

    await post.deleteOne();

    res.status(200).json({ success: true, message: 'Post deleted successfully.' });
  } catch (error) {
    next(error);
  }
};

// GET /api/posts/me  — owner's own posts, paginated + filterable
const getMyPosts = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.max(1, Math.min(100, parseInt(req.query.limit) || 20));
    const skip = (page - 1) * limit;

    const query = { author: req.user._id };
    if (req.query.state && ['draft', 'published'].includes(req.query.state)) {
      query.state = req.query.state;
    }

    const [posts, total] = await Promise.all([
      Post.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit),
      Post.countDocuments(query),
    ]);

    res.status(200).json({
      success: true,
      data: {
        posts,
        pagination: { total, page, limit, pages: Math.ceil(total / limit) },
      },
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/posts/:id/like  — authenticated
const likePost = async (req, res, next) => {
  try {
    const post = await Post.findById(req.params.id);

    if (!post) {
      return res.status(404).json({ success: false, message: 'Post not found.' });
    }

    if (post.state !== 'published') {
      return res.status(400).json({ success: false, message: 'Cannot like a draft post.' });
    }

    const alreadyLiked = post.likes.includes(req.user._id);
    if (alreadyLiked) {
      return res.status(409).json({ success: false, message: 'You have already liked this post.' });
    }

    post.likes.push(req.user._id);
    post.like_count = post.likes.length;
    await post.save();

    res.status(200).json({
      success: true,
      message: 'Post liked.',
      data: { like_count: post.like_count },
    });
  } catch (error) {
    next(error);
  }
};

// DELETE /api/posts/:id/like  — authenticated
const unlikePost = async (req, res, next) => {
  try {
    const post = await Post.findById(req.params.id);

    if (!post) {
      return res.status(404).json({ success: false, message: 'Post not found.' });
    }

    const likedIndex = post.likes.indexOf(req.user._id.toString());
    const hasLiked = post.likes.some((id) => id.toString() === req.user._id.toString());

    if (!hasLiked) {
      return res.status(400).json({ success: false, message: 'You have not liked this post.' });
    }

    post.likes = post.likes.filter((id) => id.toString() !== req.user._id.toString());
    post.like_count = post.likes.length;
    await post.save();

    res.status(200).json({
      success: true,
      message: 'Post unliked.',
      data: { like_count: post.like_count },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAllPublishedPosts,
  getSinglePost,
  createPost,
  updatePost,
  deletePost,
  getMyPosts,
  likePost,
  unlikePost,
};
