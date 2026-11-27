# PortfolioGenie — Backend API

REST API for **PortfolioGenie**, an AI-powered developer portfolio builder.
It handles accounts, JWT authentication, and one portfolio per user, and is
designed to be consumed by the React frontend with `fetch` or Axios.

> This backend is completely independent of the React app. It lives in its own
> `backend/` folder and does not touch any frontend files.

---

## Table of contents

1. [Project overview](#1-project-overview)
2. [Features](#2-features)
3. [Technologies used](#3-technologies-used)
4. [Project structure](#4-project-structure)
5. [Prerequisites](#5-prerequisites)
6. [Installation](#6-installation)
7. [Environment variables](#7-environment-variables)
8. [Database setup](#8-database-setup)
9. [Running the server](#9-running-the-server)
10. [API endpoints at a glance](#10-api-endpoints-at-a-glance)
11. [Response format](#11-response-format)
12. [Authentication](#12-authentication)
13. [Portfolio ownership rules](#13-portfolio-ownership-rules)
14. [File uploads](#14-file-uploads)
15. [Connecting the React frontend](#15-connecting-the-react-frontend)
16. [Testing](#16-testing)
17. [Security notes](#17-security-notes)
18. [Troubleshooting](#18-troubleshooting)

---

## 1. Project overview

PortfolioGenie lets a developer register, log in, and publish a portfolio
containing their headline, bio, skills, projects, work experience, education,
and social links.

The API exposes:

- **Auth**: register, login, get the current user.
- **Portfolio**: create, read, update, and delete *your own* portfolio, plus a
  public read-only endpoint for sharing a portfolio by id.
- **Uploads** (optional helper): upload a profile/project image and get a URL
  to store in `profileImage` / `projects[].image`.
- **Health**: a small uptime/database check.

Detailed endpoint-by-endpoint documentation lives in
[`API_DOCUMENTATION.md`](./API_DOCUMENTATION.md).

---

## 2. Features

- JWT authentication with `Authorization: Bearer <token>`.
- Passwords hashed with bcrypt (never stored or returned in plain text).
- Per-field request validation with express-validator.
- Consistent `{ success, message, data }` success envelope and
  `{ success, message, errors? }` error envelope.
- One portfolio per user, enforced by a unique MongoDB index.
- Ownership always derived from the JWT — a `user` id in the request body is
  ignored, so users cannot create or edit portfolios for someone else.
- Public portfolios expose only public owner fields (no email, no password).
- Centralized error handling for validation, duplicate keys, invalid ids,
  expired tokens, uploads, and unexpected failures.
- CORS restricted to the origins in `CLIENT_URL`.
- Helmet security headers, request body limits, and login/register rate
  limiting.
- Graceful MongoDB connection handling and shutdown.
- Automated Jest + Supertest test suite (33 tests) using an in-memory MongoDB.

---

## 3. Technologies used

| Layer | Technology |
| --- | --- |
| Runtime | Node.js (>= 18) |
| Framework | Express.js 4 |
| Database | MongoDB |
| ODM | Mongoose 8 |
| Auth | JSON Web Token (`jsonwebtoken`) |
| Passwords | `bcrypt` |
| Validation | `express-validator` |
| Config | `dotenv` |
| CORS | `cors` |
| Uploads | `multer` |
| Security | `helmet`, `express-rate-limit` |
| Logging | `morgan` (development only) |
| Testing | `jest`, `supertest`, `mongodb-memory-server` |

The codebase uses **CommonJS** (`require` / `module.exports`) consistently.

---

## 4. Project structure

```text
backend/
├── src/
│   ├── config/
│   │   ├── env.js                 # loads .env, validates required variables
│   │   ├── db.js                  # Mongoose connection / disconnection
│   │   └── cors.js                # allowed origins from CLIENT_URL
│   ├── models/
│   │   ├── User.js                # user schema, bcrypt hooks, toJSON
│   │   └── Portfolio.js           # portfolio + nested subdocuments
│   ├── controllers/
│   │   ├── auth.controller.js
│   │   ├── portfolio.controller.js
│   │   ├── upload.controller.js
│   │   └── health.controller.js
│   ├── services/
│   │   ├── auth.service.js        # registration / login business logic
│   │   └── portfolio.service.js   # ownership-scoped CRUD
│   ├── routes/
│   │   ├── index.js               # mounts /api routes
│   │   ├── auth.routes.js
│   │   ├── portfolio.routes.js
│   │   └── upload.routes.js
│   ├── middleware/
│   │   ├── auth.middleware.js     # JWT verification (req.user, req.userId)
│   │   ├── validate.middleware.js # express-validator result -> 400
│   │   ├── error.middleware.js    # 404 + centralized error handler
│   │   ├── rateLimiter.middleware.js
│   │   └── upload.middleware.js   # Multer disk storage
│   ├── validators/
│   │   ├── auth.validator.js
│   │   └── portfolio.validator.js
│   ├── utils/
│   │   ├── ApiError.js
│   │   ├── apiResponse.js
│   │   ├── asyncHandler.js
│   │   ├── generateToken.js
│   │   ├── isValidUrl.js
│   │   ├── pick.js
│   │   └── portfolioPayload.js
│   ├── app.js                     # Express app (exported for tests)
│   └── server.js                  # connects DB, listens, graceful shutdown
├── tests/
│   ├── setup.js                   # in-memory MongoDB lifecycle
│   └── api.test.js                # 33 endpoint / security tests
├── postman/
│   └── PortfolioGenie.postman_collection.json
├── uploads/                       # uploaded images (git-ignored)
├── .env.example
├── .gitignore
├── package.json
├── README.md
└── API_DOCUMENTATION.md
```

**MVC flow:** `route → validation middleware → auth middleware → controller →
service → model → response`.

---

## 5. Prerequisites

- **Node.js 18 or newer** (`node -v`)
- **npm** (`npm -v`)
- A MongoDB database. Either:
  - a local MongoDB server (`mongod`) running on `127.0.0.1:27017`, or
  - a free **MongoDB Atlas** cluster (no local install needed).

---

## 6. Installation

```bash
cd backend
npm install
```

Dependencies are already installed in this workspace, but the command above is
what you run on a fresh clone.

Create your environment file:

```bash
# macOS / Linux
cp .env.example .env

# Windows PowerShell
Copy-Item .env.example .env
```

Then edit `.env` (see the next section). A local `.env` has already been
generated for this workspace with a random JWT secret — you only need to point
`MONGO_URI` at your database.

---

## 7. Environment variables

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `PORT` | No | `5000` | Port the API listens on. |
| `MONGO_URI` | **Yes** | — | MongoDB connection string. |
| `JWT_SECRET` | **Yes** | — | Secret used to sign JWTs. **Minimum 32 characters.** |
| `JWT_EXPIRES_IN` | No | `7d` | Token lifetime (`15m`, `1h`, `7d`, `30d`). |
| `CLIENT_URL` | No | `http://localhost:5173` | Allowed frontend origin(s), comma-separated. |
| `BCRYPT_SALT_ROUNDS` | No | `12` | bcrypt cost factor. |
| `MAX_UPLOAD_SIZE_MB` | No | `5` | Max image upload size. |

Generate a strong secret:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

> `.env` is listed in `.gitignore`. Never commit real secrets.

If a required variable is missing, or `JWT_SECRET` is shorter than 32
characters, the server refuses to start and prints a clear message.

---

## 8. Database setup

### Option A — MongoDB Atlas (recommended, free)

1. Create an account at <https://www.mongodb.com/cloud/atlas>.
2. Create a **free M0 cluster**.
3. **Database Access** → add a database user with a password.
4. **Network Access** → add your IP address (or `0.0.0.0/0` for development).
5. **Connect → Drivers** and copy the connection string. It looks like:

   ```text
   mongodb+srv://<username>:<password>@cluster0.abcde.mongodb.net/?retryWrites=true&w=majority
   ```

6. Add the database name `portfoliogenie` before the `?`:

   ```env
   MONGO_URI=mongodb+srv://myuser:mypassword@cluster0.abcde.mongodb.net/portfoliogenie?retryWrites=true&w=majority
   ```

7. URL-encode special characters in the password (`@` → `%40`, `#` → `%23`, …).

### Option B — local MongoDB

1. Install MongoDB Community Server: <https://www.mongodb.com/try/download/community>
2. Start it (`mongod`, or the MongoDB service / MongoDB Compass).
3. Use:

   ```env
   MONGO_URI=mongodb://127.0.0.1:27017/portfoliogenie
   ```

The database and collections are created automatically on first write. No
migrations or seed scripts are needed.

---

## 9. Running the server

```bash
# development (auto-restart on file changes)
npm run dev

# production-style start
npm start
```

Expected output:

```text
[db] MongoDB connected: 127.0.0.1/portfoliogenie
[server] PortfolioGenie API listening on http://localhost:5000
[server] Environment: development
```

Verify it is alive:

```bash
curl http://localhost:5000/api/health
```

```json
{
  "success": true,
  "message": "PortfolioGenie API is running",
  "data": {
    "status": "ok",
    "environment": "development",
    "uptimeSeconds": 12,
    "database": "connected",
    "timestamp": "2026-11-24T13:16:54.340Z"
  }
}
```

Other scripts:

| Command | What it does |
| --- | --- |
| `npm start` | Start the server with Node. |
| `npm run dev` | Start with nodemon (restarts on changes). |
| `npm test` | Run the Jest + Supertest suite. |
| `npm run test:watch` | Re-run tests while coding. |

---

## 10. API endpoints at a glance

Base URL: **`http://localhost:5000/api`**

| # | Method | Endpoint | Auth | Description |
| --- | --- | --- | --- | --- |
| 1 | `GET` | `/health` | No | API + database health. |
| 2 | `POST` | `/auth/register` | No | Create an account, receive a JWT. |
| 3 | `POST` | `/auth/login` | No | Log in, receive a JWT. |
| 4 | `GET` | `/auth/me` | **Yes** | Current user's profile. |
| 5 | `POST` | `/portfolios` | **Yes** | Create your portfolio. |
| 6 | `GET` | `/portfolios/me` | **Yes** | Get your portfolio. |
| 7 | `PUT` | `/portfolios/me` | **Yes** | Update your portfolio. |
| 8 | `DELETE` | `/portfolios/me` | **Yes** | Delete your portfolio. |
| 9 | `GET` | `/portfolios/:id` | No | Public portfolio by id. |
| 10 | `POST` | `/uploads/image` | **Yes** | Upload an image (multipart). |

Full request/response examples: [`API_DOCUMENTATION.md`](./API_DOCUMENTATION.md).
A ready-to-import Postman collection is in
[`postman/PortfolioGenie.postman_collection.json`](./postman/PortfolioGenie.postman_collection.json).

---

## 11. Response format

### Success

```json
{
  "success": true,
  "message": "Portfolio retrieved successfully",
  "data": {
    "portfolio": { "...": "..." }
  }
}
```

`data` is `null` when there is nothing meaningful to return (for example, no
additional fields). Always check `success` and read `data`.

### Error

```json
{
  "success": false,
  "message": "Validation failed",
  "errors": [
    { "field": "email", "message": "Please provide a valid email address" }
  ]
}
```

`errors` is present for validation and duplicate-key failures; otherwise only
`success` and `message` are returned.

### Status codes

| Code | Meaning |
| --- | --- |
| `200` | OK |
| `201` | Created |
| `400` | Bad request / validation error / malformed id |
| `401` | Missing, invalid, or expired token; wrong credentials |
| `403` | Origin blocked by CORS |
| `404` | Route, portfolio, or user not found |
| `409` | Conflict (email already registered, portfolio already exists) |
| `413` | Request body too large |
| `429` | Too many auth attempts (rate limit) |
| `500` | Internal server error |

---

## 12. Authentication

### Register

```bash
curl -X POST http://localhost:5000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "fullName": "Jane Doe",
    "email": "jane@example.com",
    "password": "Password123"
  }'
```

```json
{
  "success": true,
  "message": "Account created successfully",
  "data": {
    "user": {
      "fullName": "Jane Doe",
      "email": "jane@example.com",
      "profileImage": "",
      "githubUsername": "",
      "_id": "66f1a2b3c4d5e6f7a8b9c0aa",
      "createdAt": "2026-11-24T10:00:00.000Z",
      "updatedAt": "2026-11-24T10:00:00.000Z",
      "id": "66f1a2b3c4d5e6f7a8b9c0aa"
    },
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```

Validation rules:

- `fullName`: required, 2–80 characters.
- `email`: required, valid email, stored lowercase, unique (409 if taken).
- `password`: required, 8–72 characters, hashed with bcrypt before saving.

### Login

```bash
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email": "jane@example.com", "password": "Password123"}'
```

Returns the same `{ user, token }` shape. Wrong email and wrong password both
return `401` with `"Invalid email or password"` (deliberately generic).

### Using the token in protected requests

Send the token in the `Authorization` header:

```http
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

```bash
curl http://localhost:5000/api/auth/me \
  -H "Authorization: Bearer <TOKEN>"
```

`GET /auth/me` returns:

```json
{
  "success": true,
  "message": "Current user retrieved successfully",
  "data": {
    "user": {
      "fullName": "Jane Doe",
      "email": "jane@example.com",
      "profileImage": "",
      "githubUsername": "",
      "_id": "66f1a2b3c4d5e6f7a8b9c0aa",
      "createdAt": "2026-11-24T10:00:00.000Z",
      "updatedAt": "2026-11-24T10:00:00.000Z",
      "id": "66f1a2b3c4d5e6f7a8b9c0aa"
    }
  }
}
```

Token errors:

| Situation | Status | Message |
| --- | --- | --- |
| No `Authorization` header | `401` | `Authentication required. Send the JWT as "Authorization: Bearer <token>".` |
| Malformed / invalid token | `401` | `Invalid authentication token.` |
| Expired token | `401` | `Your session has expired. Please log in again.` |
| User deleted after token issued | `401` | `The user belonging to this token no longer exists.` |

---

## 13. Portfolio ownership rules

- A user can have **exactly one** portfolio. Creating a second one returns
  `409 Conflict`.
- `POST /portfolios`, `GET/PUT/DELETE /portfolios/me` all require a JWT.
- The API **never** reads the owner from the request body. `user` is stripped
  from every payload and replaced with the authenticated `req.userId`.
  Sending `"user": "<someone-else-id>"` has no effect.
- `GET /portfolios/:id` is public but returns only public owner data:
  `fullName`, `profileImage`, `githubUsername`. Email and password are never
  selected.
- `GET/PUT/DELETE /portfolios/me` return `404` when you have no portfolio yet.

**Required fields**

- Portfolio: `title`
- Project: `title`, `description`
- Experience: `company`, `position`
- Education: `institution`, `degree`

Everything else is optional. URLs must start with `http://` or `https://`.
Dates accept ISO 8601 values such as `"2024-05-01"` (stored as dates) and can be
omitted or `null` (for example, an ongoing role).

`projects`, `experience`, `education`, and `socialLinks` are **replaced** when
sent on update — send the complete array/object to keep existing values.

---

## 14. File uploads

`POST /api/uploads/image` accepts `multipart/form-data` with one file in the
**`image`** field. Requires a JWT.

- Allowed types: JPEG, PNG, WEBP, GIF.
- Max size: `MAX_UPLOAD_SIZE_MB` (default 5 MB).
- Files are stored in `backend/uploads/` and served from `/uploads/<filename>`.

```bash
curl -X POST http://localhost:5000/api/uploads/image \
  -H "Authorization: Bearer <TOKEN>" \
  -F "image=@C:/path/to/avatar.png"
```

```json
{
  "success": true,
  "message": "Image uploaded successfully",
  "data": {
    "url": "http://localhost:5000/uploads/1732500000000-123456789-avatar.png",
    "path": "/uploads/1732500000000-123456789-avatar.png",
    "filename": "1732500000000-123456789-avatar.png",
    "mimetype": "image/png",
    "size": 18432
  }
}
```

Store `data.url` in `profileImage` or `projects[].image`.

> Uploads are stored on local disk. On ephemeral hosts (Render, Railway,
> Heroku), files disappear on redeploy — use S3/Cloudinary for production.

---

## 15. Connecting the React frontend

### 15.1 Start the backend

```bash
cd backend
npm run dev
```

API base URL: `http://localhost:5000/api`.

### 15.2 Allow the frontend origin

`backend/.env` must contain your dev server origin:

```env
CLIENT_URL=http://localhost:5173
```

- Vite default: `http://localhost:5173`
- Create React App default: `http://localhost:3000`
- Several origins: `CLIENT_URL=http://localhost:5173,https://myapp.vercel.app`

If the origin is not listed, the browser request fails with `403` and a CORS
message.

### 15.3 Axios setup (recommended)

```js
// src/api/client.js
import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  // No global Content-Type: Axios sends JSON for objects and lets the browser
  // set the multipart boundary for FormData uploads.
});

// Attach the JWT to every request when available.
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('portfoliogenie_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Global handling for expired/invalid sessions.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('portfoliogenie_token');
      localStorage.removeItem('portfoliogenie_user');
    }
    return Promise.reject(error);
  }
);

export default api;
```

`.env` in the React project:

```env
VITE_API_URL=http://localhost:5000/api
```

### 15.4 Register and login

```js
import api from '../api/client';

export async function register({ fullName, email, password }) {
  const { data } = await api.post('/auth/register', { fullName, email, password });
  localStorage.setItem('portfoliogenie_token', data.data.token);
  localStorage.setItem('portfoliogenie_user', JSON.stringify(data.data.user));
  return data.data.user;
}

export async function login({ email, password }) {
  const { data } = await api.post('/auth/login', { email, password });
  localStorage.setItem('portfoliogenie_token', data.data.token);
  localStorage.setItem('portfoliogenie_user', JSON.stringify(data.data.user));
  return data.data.user;
}

export async function getCurrentUser() {
  const { data } = await api.get('/auth/me');
  return data.data.user;
}
```

Form error handling:

```js
try {
  await login({ email, password });
} catch (error) {
  const message = error.response?.data?.message || 'Login failed';
  const fieldErrors = error.response?.data?.errors || [];
  // show `message` in a toast, `fieldErrors` next to the inputs
}
```

### 15.5 Load and save the portfolio

```js
// 404 simply means "no portfolio yet" - show the builder form.
export async function getMyPortfolio() {
  try {
    const { data } = await api.get('/portfolios/me');
    return data.data.portfolio;
  } catch (error) {
    if (error.response?.status === 404) return null;
    throw error;
  }
}

export async function createPortfolio(portfolio) {
  const { data } = await api.post('/portfolios', portfolio);
  return data.data.portfolio;
}

export async function updatePortfolio(partialPortfolio) {
  const { data } = await api.put('/portfolios/me', partialPortfolio);
  return data.data.portfolio;
}

export async function deletePortfolio() {
  await api.delete('/portfolios/me');
}
```

Create payload example:

```js
const portfolio = {
  title: 'Senior Full-Stack Developer',
  headline: 'I build delightful web products',
  about: 'Five years of experience with React and Node.js.',
  profileImage: 'https://example.com/avatar.png',
  skills: ['JavaScript', 'React', 'Node.js', 'MongoDB'],
  projects: [
    {
      title: 'PortfolioGenie',
      description: 'AI-powered portfolio builder for developers.',
      technologies: ['React', 'Node.js', 'MongoDB'],
      githubUrl: 'https://github.com/janedoe/portfoliogenie',
      liveUrl: 'https://portfoliogenie.example.com',
      image: 'https://example.com/project.png',
    },
  ],
  experience: [
    {
      company: 'Acme Corp',
      position: 'Frontend Developer',
      description: 'Built customer-facing dashboards.',
      startDate: '2022-01-15',
      endDate: '2024-06-30',
    },
  ],
  education: [
    {
      institution: 'State University',
      degree: 'BSc',
      field: 'Computer Science',
      startDate: '2018-09-01',
      endDate: '2022-05-20',
    },
  ],
  socialLinks: {
    github: 'https://github.com/janedoe',
    linkedin: 'https://linkedin.com/in/janedoe',
    website: 'https://janedoe.dev',
  },
};

await createPortfolio(portfolio);
```

### 15.6 Public portfolio page

```jsx
// src/pages/PublicPortfolio.jsx
import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import api from '../api/client';

export default function PublicPortfolio() {
  const { id } = useParams();
  const [portfolio, setPortfolio] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get(`/portfolios/${id}`) // no token required
      .then(({ data }) => setPortfolio(data.data.portfolio))
      .catch((err) => setError(err.response?.data?.message || 'Portfolio not found'));
  }, [id]);

  if (error) return <p>{error}</p>;
  if (!portfolio) return <p>Loading…</p>;

  return (
    <main>
      <h1>{portfolio.title}</h1>
      <h2>{portfolio.headline}</h2>
      <p>{portfolio.about}</p>
      <p>By {portfolio.user.fullName}</p>
    </main>
  );
}
```

Share link: `/portfolio/${portfolio.id}`. Use `portfolio.id` (or `_id`) — both
are returned.

### 15.7 Image upload from React

```js
export async function uploadImage(file) {
  const formData = new FormData();
  formData.append('image', file);

  // Do NOT set Content-Type manually; the browser adds the multipart boundary.
  const { data } = await api.post('/uploads/image', formData);

  return data.data.url;
}
```

### 15.8 fetch alternative (no Axios)

```js
const API_URL = 'http://localhost:5000/api';

async function request(path, { method = 'GET', body, token } = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  const payload = await response.json();

  if (!response.ok) {
    throw new Error(payload.message || 'Request failed');
  }

  return payload.data;
}

// usage
const { token, user } = await request('/auth/login', {
  method: 'POST',
  body: { email, password },
});

const me = await request('/auth/me', { token });
```

---

## 16. Testing

```bash
npm test
```

The suite starts an in-memory MongoDB, so **you do not need a running database**
to test. It covers 33 cases, including:

- registration, hashing, duplicate email, validation, login success/failure;
- `/auth/me` without, with malformed, expired, and valid tokens;
- portfolio create/read/update/delete;
- duplicate portfolio (`409`) and missing portfolio (`404`);
- ownership isolation between two users, including attempts to send another
  user's id in the body;
- public portfolio privacy (no email, no password hash);
- nested validation, date ordering, invalid ids;
- image upload auth/type checks;
- allowed and blocked CORS origins;
- unknown route `404` envelope.

Expected result:

```text
Test Suites: 1 passed, 1 total
Tests:       33 passed, 33 total
```

### Postman

1. Open Postman → **Import** →
   `backend/postman/PortfolioGenie.postman_collection.json`.
2. Keep the `baseUrl` variable (`http://localhost:5000`) or change it.
3. Run **Auth → Register** (or Login). The test script stores the returned JWT
   in the `token` collection variable.
4. Run the portfolio requests. **Create Portfolio** stores `portfolioId`, which
   **Get Public Portfolio** uses.
5. Authenticated requests use `Bearer {{token}}` automatically.

---

## 17. Security notes

- Passwords are hashed with bcrypt (`BCRYPT_SALT_ROUNDS`, default 12) in a
  `pre('save')` hook and selected out of every query (`select: false`).
- `password` is deleted in `toJSON`/`toObject` as a second line of defence.
- JWT payload contains only the user id. Change `JWT_SECRET` to invalidate all
  existing tokens.
- Ownership always comes from the verified JWT, never from client input.
- Public portfolio queries explicitly select public owner fields only.
- Request bodies are size-limited; uploads are type- and size-limited.
- Helmet sets security headers; CORS is allow-listed.
- Login/register are rate-limited to 30 attempts per 15 minutes per IP.
- Error responses never include stack traces or database internals.
- `.env` is git-ignored; `.env.example` contains no secrets.
- The example React integration stores the JWT in `localStorage` for
  simplicity. That is vulnerable to XSS, so sanitize any user-generated HTML;
  for higher-security apps, use httpOnly cookies with CSRF protection.

For production, also:

- Serve over HTTPS and set `NODE_ENV=production`.
- Restrict Atlas network access to your server's IP.
- Store images in object storage rather than local disk.
- Consider refresh tokens + short-lived access tokens for long sessions.

---

## 18. Troubleshooting

| Symptom | Cause / fix |
| --- | --- |
| `Missing required environment variable(s): MONGO_URI, JWT_SECRET` | Create `backend/.env` from `.env.example` and fill it in. |
| `JWT_SECRET must be at least 32 characters long` | Generate a longer secret. |
| `[server] Failed to start: connect ECONNREFUSED 127.0.0.1:27017` | Local MongoDB is not running, or use your Atlas URI. |
| `MongooseServerSelectionError` / timeout | Atlas: check the password, database user, and IP allow-list. |
| Browser shows a CORS error | Add the exact frontend origin to `CLIENT_URL` and restart the server. Origins are scheme + host + port. |
| `401` on every protected request | Send `Authorization: Bearer <token>`; the token may be expired. Log in again. |
| `409` when creating a portfolio | The user already has one — use `PUT /portfolios/me`. |
| `404` from `GET /portfolios/me` | No portfolio exists yet; show the builder form. |
| `EADDRINUSE` | Another process uses port 5000. Change `PORT` or stop the process. |
| `413` / upload rejected | Body or file too large; raise `MAX_UPLOAD_SIZE_MB` if appropriate. |
| Tests fail downloading MongoDB | `mongodb-memory-server` needs internet on first run to cache its binary. |

---

## Documentation map

- **README.md** (this file) — setup, configuration, and React integration.
- **API_DOCUMENTATION.md** — every endpoint with headers, bodies, responses,
  and error cases.
- **postman/PortfolioGenie.postman_collection.json** — importable requests.
- **src/** — implementation. Start at `src/app.js`, then `src/routes/`.
