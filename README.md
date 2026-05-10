# Social App API

A social media REST API built with **Node.js**, **Express**, and **MongoDB**.

## Features

- User authentication with JWT (expires in 1 hour)
- Create, read, update, and delete posts (draft/published states)
- Follow/unfollow users
- Like/unlike posts
- Paginated, searchable, and sortable public post feed
- Personal feed with state filtering
- Full test suite with Jest + Supertest

---

## Tech Stack

- **Runtime:** Node.js
- **Framework:** Express.js
- **Database:** MongoDB + Mongoose
- **Auth:** JWT (jsonwebtoken + bcryptjs)
- **Validation:** express-validator
- **Testing:** Jest + Supertest + mongodb-memory-server

---

## Getting Started

### Prerequisites

- Node.js v16+
- MongoDB (local or Atlas)

### Installation

```bash
git clone <your-repo-url>
cd social-app-api
npm install
cp .env.example .env
# Edit .env with your MongoDB URI and JWT secret
npm run dev
```

### Environment Variables

```
PORT=3000
MONGODB_URI=mongodb://localhost:27017/social-app
JWT_SECRET=your_super_secret_key
JWT_EXPIRES_IN=1h
NODE_ENV=development
```

### Run Tests

```bash
npm test
npm run test:coverage
```

---

## API Endpoints

### Auth

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/auth/signup` | No | Register a new user |
| POST | `/api/auth/signin` | No | Sign in |
| GET | `/api/auth/me` | Yes | Get current user |

### Posts

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/posts` | Optional | Get all published posts (paginated, searchable, sortable) |
| GET | `/api/posts/me` | Yes | Get my posts (filterable by state) |
| GET | `/api/posts/:id` | Optional | Get a single published post |
| POST | `/api/posts` | Yes | Create a post (starts as draft) |
| PATCH | `/api/posts/:id` | Yes (owner) | Edit or publish a post |
| DELETE | `/api/posts/:id` | Yes (owner) | Delete a post |
| POST | `/api/posts/:id/like` | Yes | Like a post |
| DELETE | `/api/posts/:id/like` | Yes | Unlike a post |

### Users

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/users/:id` | No | Get a user's public profile |
| POST | `/api/users/:id/follow` | Yes | Follow a user |
| DELETE | `/api/users/:id/follow` | Yes | Unfollow a user |
| GET | `/api/users/me/following` | Yes | Get list of users I follow |
| GET | `/api/users/me/followers` | Yes | Get list of my followers |

---

## Query Parameters

### `GET /api/posts`

| Param | Type | Description |
|-------|------|-------------|
| `page` | number | Page number (default: 1) |
| `limit` | number | Posts per page (default: 20, max: 100) |
| `search` | string | Search by title, tags, or author username |
| `order_by` | string | Sort by: `like_count`, `comment_count`, `timestamp`, `oldest` |

### `GET /api/posts/me`

| Param | Type | Description |
|-------|------|-------------|
| `state` | string | Filter by `draft` or `published` |
| `page` | number | Page number |
| `limit` | number | Posts per page |

---

## Request & Response Examples

### Signup

```http
POST /api/auth/signup
Content-Type: application/json

{
  "first_name": "Jane",
  "last_name": "Doe",
  "username": "janedoe",
  "email": "jane@example.com",
  "password": "securepassword"
}
```

**Response:**
```json
{
  "success": true,
  "token": "eyJhbGci...",
  "data": {
    "user": {
      "_id": "...",
      "first_name": "Jane",
      "last_name": "Doe",
      "username": "janedoe",
      "email": "jane@example.com"
    }
  }
}
```

### Create Post

```http
POST /api/posts
Authorization: Bearer <token>
Content-Type: application/json

{
  "title": "My First Post",
  "content": "Hello world!",
  "tags": ["intro", "hello"]
}
```

### Publish Post

```http
PATCH /api/posts/:id
Authorization: Bearer <token>
Content-Type: application/json

{
  "state": "published"
}
```

---

## Data Models

### User
```
first_name, last_name, username, email, password, bio,
profile_picture, followers[], following[], timestamps
```

### Post
```
title, content, author (ref: User), tags[], state (draft|published),
like_count, comment_count, likes[], timestamps
```

---

## Deployment

### Render / Railway / Fly.io

1. Set environment variables in the dashboard
2. Set `MONGODB_URI` to your MongoDB Atlas connection string
3. Set start command to `npm start`

### MongoDB Atlas

1. Create a free cluster at [mongodb.com/atlas](https://www.mongodb.com/atlas)
2. Whitelist `0.0.0.0/0` for cloud deployment
3. Copy your connection string to `MONGODB_URI`
