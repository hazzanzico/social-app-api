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

describe('Post Endpoints', () => {
  describe('GET /api/posts (public)', () => {
    it('should return empty posts list for unauthenticated user', async () => {
      const res = await request(app).get('/api/posts');
      expect(res.statusCode).toBe(200);
      expect(res.body.data.posts).toHaveLength(0);
    });

    it('should return only published posts', async () => {
      const { token } = await createUser();
      await request(app)
        .post('/api/posts')
        .set('Authorization', `Bearer ${token}`)
        .send({ title: 'Draft Post', content: 'Content' });

      const pub = await request(app)
        .post('/api/posts')
        .set('Authorization', `Bearer ${token}`)
        .send({ title: 'Published Post', content: 'Content' });

      await request(app)
        .patch(`/api/posts/${pub.body.data.post._id}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ state: 'published' });

      const res = await request(app).get('/api/posts');
      expect(res.statusCode).toBe(200);
      expect(res.body.data.posts).toHaveLength(1);
      expect(res.body.data.posts[0].title).toBe('Published Post');
    });

    it('should paginate results with default 20 per page', async () => {
      const res = await request(app).get('/api/posts');
      expect(res.body.data.pagination.limit).toBe(20);
    });

    it('should support custom pagination', async () => {
      const res = await request(app).get('/api/posts?page=2&limit=5');
      expect(res.body.data.pagination.page).toBe(2);
      expect(res.body.data.pagination.limit).toBe(5);
    });

    it('should search posts by title', async () => {
      const { token } = await createUser();
      const post = await request(app)
        .post('/api/posts')
        .set('Authorization', `Bearer ${token}`)
        .send({ title: 'NodeJS Tutorial', content: 'Great content' });

      await request(app)
        .patch(`/api/posts/${post.body.data.post._id}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ state: 'published' });

      const res = await request(app).get('/api/posts?search=NodeJS');
      expect(res.body.data.posts).toHaveLength(1);
    });

    it('should search posts by tag', async () => {
      const { token } = await createUser();
      const post = await request(app)
        .post('/api/posts')
        .set('Authorization', `Bearer ${token}`)
        .send({ title: 'Post', content: 'Content', tags: ['javascript'] });

      await request(app)
        .patch(`/api/posts/${post.body.data.post._id}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ state: 'published' });

      const res = await request(app).get('/api/posts?search=javascript');
      expect(res.body.data.posts).toHaveLength(1);
    });

    it('should include author info in post list', async () => {
      const { token } = await createUser();
      const post = await request(app)
        .post('/api/posts')
        .set('Authorization', `Bearer ${token}`)
        .send({ title: 'Post', content: 'Content' });

      await request(app)
        .patch(`/api/posts/${post.body.data.post._id}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ state: 'published' });

      const res = await request(app).get('/api/posts');
      expect(res.body.data.posts[0].author).toBeDefined();
      expect(res.body.data.posts[0].author.username).toBeDefined();
    });

    it('should order posts by like_count', async () => {
      const res = await request(app).get('/api/posts?order_by=like_count');
      expect(res.statusCode).toBe(200);
    });

    it('should order posts by timestamp', async () => {
      const res = await request(app).get('/api/posts?order_by=timestamp');
      expect(res.statusCode).toBe(200);
    });
  });

  describe('GET /api/posts/:id (public)', () => {
    it('should return a single published post with author info', async () => {
      const { token } = await createUser();
      const post = await request(app)
        .post('/api/posts')
        .set('Authorization', `Bearer ${token}`)
        .send({ title: 'My Post', content: 'Content here' });

      await request(app)
        .patch(`/api/posts/${post.body.data.post._id}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ state: 'published' });

      const res = await request(app).get(`/api/posts/${post.body.data.post._id}`);
      expect(res.statusCode).toBe(200);
      expect(res.body.data.post.author).toBeDefined();
      expect(res.body.data.post.author.username).toBeDefined();
    });

    it('should return 404 for draft post when accessed publicly', async () => {
      const { token } = await createUser();
      const post = await request(app)
        .post('/api/posts')
        .set('Authorization', `Bearer ${token}`)
        .send({ title: 'Draft', content: 'Content' });

      const res = await request(app).get(`/api/posts/${post.body.data.post._id}`);
      expect(res.statusCode).toBe(404);
    });

    it('should return 404 for non-existent post', async () => {
      const res = await request(app).get('/api/posts/64f0000000000000000000aa');
      expect(res.statusCode).toBe(404);
    });
  });

  describe('POST /api/posts (authenticated)', () => {
    it('should create a post in draft state', async () => {
      const { token } = await createUser();
      const res = await request(app)
        .post('/api/posts')
        .set('Authorization', `Bearer ${token}`)
        .send({ title: 'New Post', content: 'Some content', tags: ['node', 'api'] });

      expect(res.statusCode).toBe(201);
      expect(res.body.data.post.state).toBe('draft');
      expect(res.body.data.post.like_count).toBe(0);
      expect(res.body.data.post.comment_count).toBe(0);
    });

    it('should return 401 for unauthenticated user', async () => {
      const res = await request(app)
        .post('/api/posts')
        .send({ title: 'Post', content: 'Content' });
      expect(res.statusCode).toBe(401);
    });

    it('should return 400 for missing title', async () => {
      const { token } = await createUser();
      const res = await request(app)
        .post('/api/posts')
        .set('Authorization', `Bearer ${token}`)
        .send({ content: 'Content only' });
      expect(res.statusCode).toBe(400);
    });
  });

  describe('PATCH /api/posts/:id (owner)', () => {
    it('should allow owner to publish a draft post', async () => {
      const { token } = await createUser();
      const post = await request(app)
        .post('/api/posts')
        .set('Authorization', `Bearer ${token}`)
        .send({ title: 'Draft', content: 'Content' });

      const res = await request(app)
        .patch(`/api/posts/${post.body.data.post._id}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ state: 'published' });

      expect(res.statusCode).toBe(200);
      expect(res.body.data.post.state).toBe('published');
    });

    it('should allow owner to edit post content', async () => {
      const { token } = await createUser();
      const post = await request(app)
        .post('/api/posts')
        .set('Authorization', `Bearer ${token}`)
        .send({ title: 'Old Title', content: 'Old content' });

      const res = await request(app)
        .patch(`/api/posts/${post.body.data.post._id}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ title: 'New Title' });

      expect(res.statusCode).toBe(200);
      expect(res.body.data.post.title).toBe('New Title');
    });

    it('should return 403 for non-owner', async () => {
      const { token: token1 } = await createUser();
      const { token: token2 } = await createUser({
        username: 'user2',
        email: 'user2@example.com',
      });

      const post = await request(app)
        .post('/api/posts')
        .set('Authorization', `Bearer ${token1}`)
        .send({ title: 'Post', content: 'Content' });

      const res = await request(app)
        .patch(`/api/posts/${post.body.data.post._id}`)
        .set('Authorization', `Bearer ${token2}`)
        .send({ state: 'published' });

      expect(res.statusCode).toBe(403);
    });
  });

  describe('DELETE /api/posts/:id (owner)', () => {
    it('should allow owner to delete a post', async () => {
      const { token } = await createUser();
      const post = await request(app)
        .post('/api/posts')
        .set('Authorization', `Bearer ${token}`)
        .send({ title: 'To Delete', content: 'Content' });

      const res = await request(app)
        .delete(`/api/posts/${post.body.data.post._id}`)
        .set('Authorization', `Bearer ${token}`);

      expect(res.statusCode).toBe(200);

      const check = await request(app).get(`/api/posts/${post.body.data.post._id}`);
      expect(check.statusCode).toBe(404);
    });

    it('should return 403 for non-owner', async () => {
      const { token: token1 } = await createUser();
      const { token: token2 } = await createUser({
        username: 'user2',
        email: 'user2@example.com',
      });

      const post = await request(app)
        .post('/api/posts')
        .set('Authorization', `Bearer ${token1}`)
        .send({ title: 'Post', content: 'Content' });

      const res = await request(app)
        .delete(`/api/posts/${post.body.data.post._id}`)
        .set('Authorization', `Bearer ${token2}`);

      expect(res.statusCode).toBe(403);
    });
  });

  describe('GET /api/posts/me (owner)', () => {
    it('should return all posts (draft + published) for owner', async () => {
      const { token } = await createUser();

      const post1 = await request(app)
        .post('/api/posts')
        .set('Authorization', `Bearer ${token}`)
        .send({ title: 'Draft Post', content: 'Content' });

      const post2 = await request(app)
        .post('/api/posts')
        .set('Authorization', `Bearer ${token}`)
        .send({ title: 'Published Post', content: 'Content' });

      await request(app)
        .patch(`/api/posts/${post2.body.data.post._id}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ state: 'published' });

      const res = await request(app)
        .get('/api/posts/me')
        .set('Authorization', `Bearer ${token}`);

      expect(res.statusCode).toBe(200);
      expect(res.body.data.posts).toHaveLength(2);
    });

    it('should filter by state=draft', async () => {
      const { token } = await createUser();

      await request(app)
        .post('/api/posts')
        .set('Authorization', `Bearer ${token}`)
        .send({ title: 'Draft Post', content: 'Content' });

      const post2 = await request(app)
        .post('/api/posts')
        .set('Authorization', `Bearer ${token}`)
        .send({ title: 'Published Post', content: 'Content' });

      await request(app)
        .patch(`/api/posts/${post2.body.data.post._id}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ state: 'published' });

      const res = await request(app)
        .get('/api/posts/me?state=draft')
        .set('Authorization', `Bearer ${token}`);

      expect(res.body.data.posts).toHaveLength(1);
      expect(res.body.data.posts[0].state).toBe('draft');
    });
  });

  describe('POST /api/posts/:id/like & DELETE /api/posts/:id/like', () => {
    let token, postId;

    beforeEach(async () => {
      const user = await createUser();
      token = user.token;

      const post = await request(app)
        .post('/api/posts')
        .set('Authorization', `Bearer ${token}`)
        .send({ title: 'Likeable Post', content: 'Content' });

      await request(app)
        .patch(`/api/posts/${post.body.data.post._id}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ state: 'published' });

      postId = post.body.data.post._id;
    });

    it('should like a post', async () => {
      const res = await request(app)
        .post(`/api/posts/${postId}/like`)
        .set('Authorization', `Bearer ${token}`);
      expect(res.statusCode).toBe(200);
      expect(res.body.data.like_count).toBe(1);
    });

    it('should not allow liking the same post twice', async () => {
      await request(app)
        .post(`/api/posts/${postId}/like`)
        .set('Authorization', `Bearer ${token}`);

      const res = await request(app)
        .post(`/api/posts/${postId}/like`)
        .set('Authorization', `Bearer ${token}`);

      expect(res.statusCode).toBe(409);
    });

    it('should unlike a post', async () => {
      await request(app)
        .post(`/api/posts/${postId}/like`)
        .set('Authorization', `Bearer ${token}`);

      const res = await request(app)
        .delete(`/api/posts/${postId}/like`)
        .set('Authorization', `Bearer ${token}`);

      expect(res.statusCode).toBe(200);
      expect(res.body.data.like_count).toBe(0);
    });

    it('should return 400 when unliking a post not liked', async () => {
      const res = await request(app)
        .delete(`/api/posts/${postId}/like`)
        .set('Authorization', `Bearer ${token}`);
      expect(res.statusCode).toBe(400);
    });

    it('should return 401 for unauthenticated like', async () => {
      const res = await request(app).post(`/api/posts/${postId}/like`);
      expect(res.statusCode).toBe(401);
    });
  });
});
