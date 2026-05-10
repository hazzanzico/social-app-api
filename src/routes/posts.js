const express = require('express');
const { body } = require('express-validator');
const {
  getAllPublishedPosts,
  getSinglePost,
  createPost,
  updatePost,
  deletePost,
  getMyPosts,
  likePost,
  unlikePost,
} = require('../controllers/postController');
const { protect, optionalAuth } = require('../middleware/auth');

const router = express.Router();

// Public routes
router.get('/', optionalAuth, getAllPublishedPosts);
router.get('/me', protect, getMyPosts);      // must be before /:id
router.get('/:id', optionalAuth, getSinglePost);

// Authenticated routes
router.post(
  '/',
  protect,
  [
    body('title').trim().notEmpty().withMessage('Title is required'),
    body('content').trim().notEmpty().withMessage('Content is required'),
  ],
  createPost
);

router.patch('/:id', protect, updatePost);
router.delete('/:id', protect, deletePost);

router.post('/:id/like', protect, likePost);
router.delete('/:id/like', protect, unlikePost);

module.exports = router;
