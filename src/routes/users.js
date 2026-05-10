const express = require('express');
const {
  followUser,
  unfollowUser,
  getFollowing,
  getFollowers,
  getUserProfile,
} = require('../controllers/userController');
const { protect } = require('../middleware/auth');

const router = express.Router();

// Must be before /:id to avoid conflict
router.get('/me/following', protect, getFollowing);
router.get('/me/followers', protect, getFollowers);

// Follow / unfollow
router.post('/:id/follow', protect, followUser);
router.delete('/:id/follow', protect, unfollowUser);

// Public profile
router.get('/:id', getUserProfile);

module.exports = router;
