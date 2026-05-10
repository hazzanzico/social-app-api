const User = require('../models/User');

// POST /api/users/:id/follow
const followUser = async (req, res, next) => {
  try {
    const targetId = req.params.id;
    const currentUserId = req.user._id.toString();

    if (targetId === currentUserId) {
      return res.status(400).json({ success: false, message: 'You cannot follow yourself.' });
    }

    const targetUser = await User.findById(targetId);
    if (!targetUser) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const alreadyFollowing = req.user.following.some((id) => id.toString() === targetId);
    if (alreadyFollowing) {
      return res.status(409).json({ success: false, message: 'You are already following this user.' });
    }

    // Add to current user's following
    await User.findByIdAndUpdate(currentUserId, { $addToSet: { following: targetId } });
    // Add to target user's followers
    await User.findByIdAndUpdate(targetId, { $addToSet: { followers: currentUserId } });

    res.status(200).json({ success: true, message: `You are now following ${targetUser.username}.` });
  } catch (error) {
    next(error);
  }
};

// DELETE /api/users/:id/follow
const unfollowUser = async (req, res, next) => {
  try {
    const targetId = req.params.id;
    const currentUserId = req.user._id.toString();

    if (targetId === currentUserId) {
      return res.status(400).json({ success: false, message: 'You cannot unfollow yourself.' });
    }

    const targetUser = await User.findById(targetId);
    if (!targetUser) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const isFollowing = req.user.following.some((id) => id.toString() === targetId);
    if (!isFollowing) {
      return res.status(400).json({ success: false, message: 'You are not following this user.' });
    }

    await User.findByIdAndUpdate(currentUserId, { $pull: { following: targetId } });
    await User.findByIdAndUpdate(targetId, { $pull: { followers: currentUserId } });

    res.status(200).json({ success: true, message: `You have unfollowed ${targetUser.username}.` });
  } catch (error) {
    next(error);
  }
};

// GET /api/users/me/following
const getFollowing = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).populate(
      'following',
      'first_name last_name username profile_picture bio'
    );

    res.status(200).json({
      success: true,
      data: {
        following: user.following,
        count: user.following.length,
      },
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/users/me/followers
const getFollowers = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).populate(
      'followers',
      'first_name last_name username profile_picture bio'
    );

    res.status(200).json({
      success: true,
      data: {
        followers: user.followers,
        count: user.followers.length,
      },
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/users/:id  — public profile
const getUserProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id).select(
      'first_name last_name username bio profile_picture followers following createdAt'
    );

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    res.status(200).json({ success: true, data: { user } });
  } catch (error) {
    next(error);
  }
};

module.exports = { followUser, unfollowUser, getFollowing, getFollowers, getUserProfile };
