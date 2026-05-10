process.env.JWT_SECRET = 'test_secret';
process.env.JWT_EXPIRES_IN = '1h';
process.env.NODE_ENV = 'test';

const request = require('supertest');
const app = require('../src/app');
const { connect, disconnect, clearCollections } = require('./setup');

beforeAll(async () => await connect());
afterAll(async () => await disconnect());
afterEach(async () => await clearCollections());

const createUser = async (overrides = {}) => {
  const base = {
    first_name: 'Test',
    last_name: 'User',
    username: 'testuser',
    email: 'test@example.com',
    password: 'password123',
  };
  const res = await request(app)
    .post('/api/auth/signup')
    .send({ ...base, ...overrides });
  return { token: res.body.token, user: res.body.data.user };
};

describe('User / Follow Endpoints', () => {
  describe('GET /api/users/:id (public profile)', () => {
    it('should return a user profile', async () => {
      const { user } = await createUser();
      const res = await request(app).get(`/api/users/${user._id}`);
      expect(res.statusCode).toBe(200);
      expect(res.body.data.user.username).toBe('testuser');
      expect(res.body.data.user.password).toBeUndefined();
    });

    it('should return 404 for non-existent user', async () => {
      const res = await request(app).get('/api/users/64f0000000000000000000aa');
      expect(res.statusCode).toBe(404);
    });
  });

  describe('POST /api/users/:id/follow', () => {
    it('should allow a user to follow another user', async () => {
      const { token: token1 } = await createUser();
      const { user: user2 } = await createUser({ username: 'user2', email: 'user2@example.com' });

      const res = await request(app)
        .post(`/api/users/${user2._id}/follow`)
        .set('Authorization', `Bearer ${token1}`);

      expect(res.statusCode).toBe(200);
    });

    it('should not allow following yourself', async () => {
      const { token, user } = await createUser();
      const res = await request(app)
        .post(`/api/users/${user._id}/follow`)
        .set('Authorization', `Bearer ${token}`);
      expect(res.statusCode).toBe(400);
    });

    it('should not allow following the same user twice', async () => {
      const { token: token1 } = await createUser();
      const { user: user2 } = await createUser({ username: 'user2', email: 'user2@example.com' });

      await request(app)
        .post(`/api/users/${user2._id}/follow`)
        .set('Authorization', `Bearer ${token1}`);

      const res = await request(app)
        .post(`/api/users/${user2._id}/follow`)
        .set('Authorization', `Bearer ${token1}`);

      expect(res.statusCode).toBe(409);
    });

    it('should return 401 for unauthenticated user', async () => {
      const { user } = await createUser();
      const res = await request(app).post(`/api/users/${user._id}/follow`);
      expect(res.statusCode).toBe(401);
    });

    it('should return 404 for non-existent target user', async () => {
      const { token } = await createUser();
      const res = await request(app)
        .post('/api/users/64f0000000000000000000aa/follow')
        .set('Authorization', `Bearer ${token}`);
      expect(res.statusCode).toBe(404);
    });
  });

  describe('DELETE /api/users/:id/follow', () => {
    it('should allow unfollowing a user', async () => {
      const { token: token1 } = await createUser();
      const { user: user2 } = await createUser({ username: 'user2', email: 'user2@example.com' });

      await request(app)
        .post(`/api/users/${user2._id}/follow`)
        .set('Authorization', `Bearer ${token1}`);

      const res = await request(app)
        .delete(`/api/users/${user2._id}/follow`)
        .set('Authorization', `Bearer ${token1}`);

      expect(res.statusCode).toBe(200);
    });

    it('should return 400 when unfollowing a user not followed', async () => {
      const { token: token1 } = await createUser();
      const { user: user2 } = await createUser({ username: 'user2', email: 'user2@example.com' });

      const res = await request(app)
        .delete(`/api/users/${user2._id}/follow`)
        .set('Authorization', `Bearer ${token1}`);

      expect(res.statusCode).toBe(400);
    });

    it('should not allow unfollowing yourself', async () => {
      const { token, user } = await createUser();
      const res = await request(app)
        .delete(`/api/users/${user._id}/follow`)
        .set('Authorization', `Bearer ${token}`);
      expect(res.statusCode).toBe(400);
    });
  });

  describe('GET /api/users/me/following', () => {
    it('should return list of users being followed', async () => {
      const { token: token1 } = await createUser();
      const { user: user2 } = await createUser({ username: 'user2', email: 'user2@example.com' });

      await request(app)
        .post(`/api/users/${user2._id}/follow`)
        .set('Authorization', `Bearer ${token1}`);

      const res = await request(app)
        .get('/api/users/me/following')
        .set('Authorization', `Bearer ${token1}`);

      expect(res.statusCode).toBe(200);
      expect(res.body.data.following).toHaveLength(1);
      expect(res.body.data.following[0].username).toBe('user2');
    });

    it('should return empty list when not following anyone', async () => {
      const { token } = await createUser();
      const res = await request(app)
        .get('/api/users/me/following')
        .set('Authorization', `Bearer ${token}`);

      expect(res.statusCode).toBe(200);
      expect(res.body.data.following).toHaveLength(0);
    });

    it('should return 401 for unauthenticated request', async () => {
      const res = await request(app).get('/api/users/me/following');
      expect(res.statusCode).toBe(401);
    });
  });

  describe('GET /api/users/me/followers', () => {
    it('should return list of followers', async () => {
      const { token: token1, user: user1 } = await createUser();
      const { token: token2 } = await createUser({ username: 'user2', email: 'user2@example.com' });

      await request(app)
        .post(`/api/users/${user1._id}/follow`)
        .set('Authorization', `Bearer ${token2}`);

      const res = await request(app)
        .get('/api/users/me/followers')
        .set('Authorization', `Bearer ${token1}`);

      expect(res.statusCode).toBe(200);
      expect(res.body.data.followers).toHaveLength(1);
      expect(res.body.data.followers[0].username).toBe('user2');
    });

    it('should return empty list when no followers', async () => {
      const { token } = await createUser();
      const res = await request(app)
        .get('/api/users/me/followers')
        .set('Authorization', `Bearer ${token}`);

      expect(res.statusCode).toBe(200);
      expect(res.body.data.followers).toHaveLength(0);
    });

    it('should return 401 for unauthenticated request', async () => {
      const res = await request(app).get('/api/users/me/followers');
      expect(res.statusCode).toBe(401);
    });
  });
});
