process.env.JWT_SECRET = 'test_secret';
process.env.JWT_EXPIRES_IN = '1h';
process.env.NODE_ENV = 'test';

const request = require('supertest');
const app = require('../src/app');
const { connect, disconnect, clearCollections } = require('./setup');

beforeAll(async () => await connect());
afterAll(async () => await disconnect());
afterEach(async () => await clearCollections());

describe('Auth Endpoints', () => {
  const validUser = {
    first_name: 'John',
    last_name: 'Doe',
    username: 'johndoe',
    email: 'john@example.com',
    password: 'password123',
  };

  describe('POST /api/auth/signup', () => {
    it('should create a new user and return a token', async () => {
      const res = await request(app).post('/api/auth/signup').send(validUser);
      expect(res.statusCode).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.token).toBeDefined();
      expect(res.body.data.user.email).toBe(validUser.email);
      expect(res.body.data.user.password).toBeUndefined();
    });

    it('should not return password in response', async () => {
      const res = await request(app).post('/api/auth/signup').send(validUser);
      expect(res.body.data.user.password).toBeUndefined();
    });

    it('should return 400 for missing required fields', async () => {
      const res = await request(app).post('/api/auth/signup').send({ email: 'x@x.com' });
      expect(res.statusCode).toBe(400);
    });

    it('should return 400 for invalid email', async () => {
      const res = await request(app)
        .post('/api/auth/signup')
        .send({ ...validUser, email: 'not-an-email' });
      expect(res.statusCode).toBe(400);
    });

    it('should return 400 for password shorter than 6 chars', async () => {
      const res = await request(app)
        .post('/api/auth/signup')
        .send({ ...validUser, password: '123' });
      expect(res.statusCode).toBe(400);
    });

    it('should return 409 for duplicate email', async () => {
      await request(app).post('/api/auth/signup').send(validUser);
      const res = await request(app).post('/api/auth/signup').send(validUser);
      expect(res.statusCode).toBe(409);
    });

    it('should return 409 for duplicate username', async () => {
      await request(app).post('/api/auth/signup').send(validUser);
      const res = await request(app)
        .post('/api/auth/signup')
        .send({ ...validUser, email: 'other@example.com' });
      expect(res.statusCode).toBe(409);
    });
  });

  describe('POST /api/auth/signin', () => {
    beforeEach(async () => {
      await request(app).post('/api/auth/signup').send(validUser);
    });

    it('should sign in with valid credentials', async () => {
      const res = await request(app)
        .post('/api/auth/signin')
        .send({ email: validUser.email, password: validUser.password });
      expect(res.statusCode).toBe(200);
      expect(res.body.token).toBeDefined();
    });

    it('should return 401 for wrong password', async () => {
      const res = await request(app)
        .post('/api/auth/signin')
        .send({ email: validUser.email, password: 'wrongpassword' });
      expect(res.statusCode).toBe(401);
    });

    it('should return 401 for non-existent email', async () => {
      const res = await request(app)
        .post('/api/auth/signin')
        .send({ email: 'noone@example.com', password: 'password123' });
      expect(res.statusCode).toBe(401);
    });
  });

  describe('GET /api/auth/me', () => {
    let token;

    beforeEach(async () => {
      const res = await request(app).post('/api/auth/signup').send(validUser);
      token = res.body.token;
    });

    it('should return current user when authenticated', async () => {
      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${token}`);
      expect(res.statusCode).toBe(200);
      expect(res.body.data.user.email).toBe(validUser.email);
    });

    it('should return 401 without token', async () => {
      const res = await request(app).get('/api/auth/me');
      expect(res.statusCode).toBe(401);
    });

    it('should return 401 with invalid token', async () => {
      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', 'Bearer invalidtoken');
      expect(res.statusCode).toBe(401);
    });
  });
});
