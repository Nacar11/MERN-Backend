# Social Backend API

> Backend API for Social — a nightlife-themed social media application built with the MERN stack.

## Tech Stack

| Technology | Purpose |
|-----------|---------|
| **Node.js** | Server runtime |
| **Express** | HTTP framework & middleware pipeline |
| **MongoDB Atlas** | Cloud database |
| **Mongoose** | ODM — schema modeling, queries, validation |
| **JWT** | Bearer token authentication |
| **bcrypt** | Password hashing |
| **GridFS** | Binary image storage in MongoDB |
| **Multer** | Multipart file upload parsing |
| **Helmet** | Security headers |
| **CORS** | Cross-origin resource sharing |
| **Vercel** | Serverless deployment |

## Prerequisites

- **Node.js** >= 18.0.0
- **MongoDB Atlas** account (or local MongoDB instance)

## Setup

```bash
# 1. Clone the repository
git clone https://github.com/Nacar11/MERN-Backend.git
cd MERN-Backend

# 2. Install dependencies
npm install

# 3. Create .env file from template
cp .env.example .env

# 4. Fill in your environment variables in .env
#    - MONGO_URI: Your MongoDB connection string
#    - SECRET: A strong JWT secret key
#    - CLIENT_URL: Your frontend URL (e.g., http://localhost:5173)
```

## Scripts

| Command | Description |
|---------|-------------|
| `npm start` | Start production server |
| `npm run dev` | Start development server with hot-reload (nodemon) |

## API Endpoints

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `POST` | `/api/user/signup` | Public | Register user → JWT |
| `POST` | `/api/user/login` | Public | Login → JWT |
| `GET` | `/api/user/profile` | Bearer | Current user profile |
| `GET` | `/api/posts/all` | Bearer | All posts (paginated) |
| `GET` | `/api/posts` | Bearer | Current user's posts (paginated) |
| `GET` | `/api/posts/:id` | Bearer | Single post by ID |
| `POST` | `/api/posts` | Bearer | Create post (multipart, up to 5 images) |
| `PATCH` | `/api/posts/:id` | Bearer | Update post (title/content, owner-only) |
| `DELETE` | `/api/posts/:id` | Bearer | Delete post + GridFS images (owner-only) |
| `GET` | `/api/posts/image/:filename` | Public | Stream image by filename (cached 1yr) |
| `GET` | `/api/posts/image/id/:id` | Public | Stream image by ObjectId |
| `GET` | `/health` | Public | Health check with DB status |

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `4000` | Server port |
| `NODE_ENV` | `development` | Environment mode |
| `MONGO_URI` | — | MongoDB Atlas connection string |
| `SECRET` | — | JWT signing secret |
| `CLIENT_URL` | `*` | CORS allowed origins (comma-separated) |

## Architecture

```
server.js              → Express app, middleware pipeline, startup
config/                → Database, GridFS, constants
models/                → Mongoose schemas (User, Post)
routes/                → Express routers (thin wrappers)
services/              → Business logic (static class methods)
middlewares/           → Auth, validation, security, upload, error handling
utils/                 → Helpers (asyncHandler, errors, logger, response, fileUpload)
```

All business logic lives in **service classes with static methods**. Routes are thin wrappers that destructure requests, call services, and return `ApiResponse` formatted responses.

## Deployment (Vercel)

The app is configured for Vercel serverless deployment via `vercel.json`. Database connections are lazily initialized on cold starts.

## License

ISC
