# PortfolioGenie API — Endpoint Reference

Complete, implementation-accurate documentation for every endpoint exposed by
the PortfolioGenie backend.

- **Base URL (local):** `http://localhost:5000`
- **API prefix:** `/api`
- **Content type:** `application/json` (except the image upload, which uses
  `multipart/form-data`)
- **Auth scheme:** JWT Bearer token

---

## Table of contents

1. [Conventions](#1-conventions)
2. [Authentication endpoints](#2-authentication-endpoints)
   - [Register](#21-register)
   - [Login](#22-login)
   - [Get current user](#23-get-current-user)
3. [Portfolio endpoints](#3-portfolio-endpoints)
   - [Create portfolio](#31-create-portfolio)
   - [Get my portfolios](#32-get-my-portfolios)
   - [Update a portfolio](#33-update-a-portfolio)
   - [Delete a portfolio](#34-delete-a-portfolio)
   - [Get public portfolio](#35-get-public-portfolio)
4. [Upload endpoint](#4-upload-endpoint)
5. [Health endpoint](#5-health-endpoint)
6. [Data models](#6-data-models)
7. [Validation reference](#7-validation-reference)
8. [Error catalogue](#8-error-catalogue)

---

## 1. Conventions

### 1.1 Success envelope

Every successful response has this shape:

```json
{
  "success": true,
  "message": "Human readable message",
  "data": {}
}
```

### 1.2 Error envelope

```json
{
  "success": false,
  "message": "Human readable error"
}
```

Validation and duplicate-key errors add an `errors` array:

```json
{
  "success": false,
  "message": "Validation failed",
  "errors": [
    { "field": "email", "message": "Please provide a valid email address" },
    { "field": "password", "message": "Password must be between 8 and 72 characters" }
  ]
}
```

Nested fields use bracket notation: `projects[0].title`,
`experience[1].endDate`.

### 1.3 Headers

| Header | Required | Used by |
| --- | --- | --- |
| `Content-Type: application/json` | Yes, for JSON bodies | All JSON endpoints |
| `Authorization: Bearer <token>` | Yes, for protected endpoints | `/auth/me`, `GET /portfolios/my`, `POST /portfolios`, `PUT /portfolios/:id`, `DELETE /portfolios/:id`, `/uploads/image` |
| `Content-Type: multipart/form-data` | Yes | `POST /uploads/image` |

### 1.4 Identifiers

Documents return both `_id` (MongoDB ObjectId) and a virtual `id` (same value).
Use `id` in React code. A malformed portfolio id returns `400`; a well-formed
id that does not exist returns `404`.

### 1.5 Dates

Input dates accept ISO 8601 strings (`2024-05-01` or
`2024-05-01T09:30:00.000Z`). Output dates are ISO strings
(`"2024-05-01T00:00:00.000Z"`). `endDate: null` means "present/ongoing".

### 1.6 Authentication requirement

For protected endpoints, the server:

1. Reads the `Authorization` header.
2. Requires the `Bearer ` prefix.
3. Verifies the JWT signature and expiry using `JWT_SECRET`.
4. Loads the user; if deleted, rejects the request.
5. Sets `req.user` and `req.userId` from the verified token.

The request body is **never** used to decide who owns a portfolio. One user can own multiple portfolios; update and delete operations are scoped by both portfolio id and authenticated user id.

### 1.7 Rate limiting

`POST /auth/register` and `POST /auth/login` allow **30 requests per 15
minutes per IP**. Exceeding the limit returns:

```json
{
  "success": false,
  "message": "Too many authentication attempts. Please try again in 15 minutes."
}
```

Status: `429 Too Many Requests`.

---

## 2. Authentication endpoints

### 2.1 Register

Create a new account and receive a JWT.

| Property | Value |
| --- | --- |
| **Method** | `POST` |
| **URL** | `/api/auth/register` |
| **Auth required** | No |
| **Success status** | `201 Created` |
| **Rate limited** | Yes (30 / 15 min / IP) |

#### Headers

```http
Content-Type: application/json
```

#### Request body

| Field | Type | Required | Rules |
| --- | --- | --- | --- |
| `fullName` | string | Yes | 2–80 characters, trimmed |
| `email` | string | Yes | Valid email, unique, stored lowercase |
| `password` | string | Yes | 8–72 characters; hashed with bcrypt |

#### Example request

```bash
curl -X POST http://localhost:5000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "fullName": "Jane Doe",
    "email": "jane@example.com",
    "password": "Password123"
  }'
```

#### Success response — `201`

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
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjY2ZjFhMm..."`
  }
}
```

The password is never present in the response. The token is valid for
`JWT_EXPIRES_IN` (default 7 days).

#### Errors

| Status | When | Example message |
| --- | --- | --- |
| `400` | Missing/invalid fields | `Validation failed` + `errors[]` |
| `409` | Email already registered (case-insensitive) | `An account with this email already exists` |
| `429` | Too many attempts | `Too many authentication attempts. Please try again in 15 minutes.` |
| `500` | Unexpected failure | `Something went wrong` |

Validation example — `400`:

```json
{
  "success": false,
  "message": "Validation failed",
  "errors": [
    { "field": "fullName", "message": "Full name is required" },
    { "field": "email", "message": "Please provide a valid email address" },
    { "field": "password", "message": "Password must be between 8 and 72 characters" }
  ]
}
```

Duplicate email — `409`:

```json
{
  "success": false,
  "message": "An account with this email already exists",
  "errors": [
    { "field": "email", "message": "An account with this email already exists" }
  ]
}
```

---

### 2.2 Login

Authenticate with email and password.

| Property | Value |
| --- | --- |
| **Method** | `POST` |
| **URL** | `/api/auth/login` |
| **Auth required** | No |
| **Success status** | `200 OK` |
| **Rate limited** | Yes (30 / 15 min / IP) |

#### Headers

```http
Content-Type: application/json
```

#### Request body

| Field | Type | Required | Rules |
| --- | --- | --- | --- |
| `email` | string | Yes | Valid email |
| `password` | string | Yes | Non-empty string |

#### Example request

```bash
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email": "jane@example.com", "password": "Password123"}'
```

#### Success response — `200`

```json
{
  "success": true,
  "message": "Logged in successfully",
  "data": {
    "user": {
      "_id": "66f1a2b3c4d5e6f7a8b9c0aa",
      "fullName": "Jane Doe",
      "email": "jane@example.com",
      "profileImage": "",
      "githubUsername": "",
      "createdAt": "2026-11-24T10:00:00.000Z",
      "updatedAt": "2026-11-24T10:00:00.000Z",
      "id": "66f1a2b3c4d5e6f7a8b9c0aa"
    },
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```

#### Errors

| Status | When | Message |
| --- | --- | --- |
| `400` | Missing fields / invalid email format | `Validation failed` + `errors[]` |
| `401` | Unknown email **or** wrong password | `Invalid email or password` |
| `429` | Too many attempts | `Too many authentication attempts. Please try again in 15 minutes.` |

Wrong password — `401`:

```json
{
  "success": false,
  "message": "Invalid email or password"
}
```

> The same message is returned for unknown emails, so the API does not reveal
> which email addresses have accounts.

---

### 2.3 Get current user

Return the authenticated user's profile.

| Property | Value |
| --- | --- |
| **Method** | `GET` |
| **URL** | `/api/auth/me` |
| **Auth required** | **Yes** |
| **Success status** | `200 OK` |

#### Headers

```http
Authorization: Bearer <token>
```

#### Request body

None.

#### Example request

```bash
curl http://localhost:5000/api/auth/me \
  -H "Authorization: Bearer <TOKEN>"
```

#### Success response — `200`

```json
{
  "success": true,
  "message": "Current user retrieved successfully",
  "data": {
    "user": {
      "_id": "66f1a2b3c4d5e6f7a8b9c0aa",
      "fullName": "Jane Doe",
      "email": "jane@example.com",
      "profileImage": "",
      "githubUsername": "",
      "createdAt": "2026-11-24T10:00:00.000Z",
      "updatedAt": "2026-11-24T10:00:00.000Z",
      "id": "66f1a2b3c4d5e6f7a8b9c0aa"
    }
  }
}
```

#### Errors

| Status | When | Message |
| --- | --- | --- |
| `401` | No/malformed/expired token, or the account was deleted | See below |

Token error messages:

```json
{ "success": false, "message": "Authentication required. Send the JWT as \"Authorization: Bearer <token>\"." }
```

```json
{ "success": false, "message": "Invalid authentication token." }
```

```json
{ "success": false, "message": "Your session has expired. Please log in again." }
```

```json
{ "success": false, "message": "The user belonging to this token no longer exists." }
```

---

## 3. Portfolio endpoints

### 3.1 Create portfolio

Create a new portfolio for the authenticated user. A user may create multiple portfolios.

| Property | Value |
| --- | --- |
| **Method** | `POST` |
| **URL** | `/api/portfolios` |
| **Auth required** | **Yes** |
| **Success status** | `201 Created` |

#### Headers

```http
Content-Type: application/json
Authorization: Bearer <token>
```

#### Request body

`fullName` and `title` are required. All other top-level fields are optional.

| Field | Type | Required | Rules |
| --- | --- | --- | --- |
| `fullName` | string | **Yes** | 1–120 characters |
| `title` | string | **Yes** | 1–120 characters |
| `headline` | string | No | Max 160 characters |
| `about` | string | No | Max 5000 characters |
| `profileImage` | string | No | Absolute `http(s)` URL |
| `skills` | string[] | No | Each 1–60 characters |
| `projects` | object[] | No | See [project object](#61-project-object) |
| `experience` | object[] | No | See [experience object](#62-experience-object) |
| `education` | object[] | No | See [education object](#63-education-object) |
| `socialLinks` | object | No | `github`, `linkedin`, `website` — each a URL |

`user`, `_id`, `createdAt`, and `updatedAt` are ignored if sent. The owner is always taken from the authenticated JWT.

#### Example request

```bash
curl -X POST http://localhost:5000/api/portfolios \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <TOKEN>" \
  -d '{
    "fullName": "Jane Doe",
    "title": "Senior Full-Stack Developer",
    "headline": "I build delightful web products",
    "about": "Five years of experience building React and Node.js applications.",
    "profileImage": "https://example.com/avatar.png",
    "skills": ["JavaScript", "React", "Node.js", "MongoDB"],
    "projects": [
      {
        "title": "PortfolioGenie",
        "description": "AI-powered portfolio builder for developers.",
        "technologies": ["React", "Node.js", "MongoDB"],
        "githubUrl": "https://github.com/janedoe/portfoliogenie",
        "liveUrl": "https://portfoliogenie.example.com",
        "image": "https://example.com/project.png"
      }
    ],
    "experience": [
      {
        "company": "Acme Corp",
        "position": "Frontend Developer",
        "description": "Built and maintained customer-facing dashboards.",
        "startDate": "2022-01-15",
        "endDate": "2024-06-30"
      }
    ],
    "education": [
      {
        "institution": "State University",
        "degree": "BSc",
        "field": "Computer Science",
        "startDate": "2018-09-01",
        "endDate": "2022-05-20"
      }
    ],
    "socialLinks": {
      "github": "https://github.com/janedoe",
      "linkedin": "https://linkedin.com/in/janedoe",
      "website": "https://janedoe.dev"
    }
  }'
```

#### Success response — `201`

```json
{
  "success": true,
  "message": "Portfolio created successfully",
  "data": {
    "portfolio": {
      "user": "66f1a2b3c4d5e6f7a8b9c0aa",
      "fullName": "Jane Doe",
      "title": "Senior Full-Stack Developer",
      "headline": "I build delightful web products",
      "about": "Five years of experience building React and Node.js applications.",
      "profileImage": "https://example.com/avatar.png",
      "skills": ["JavaScript", "React", "Node.js", "MongoDB"],
      "projects": [
        {
          "title": "PortfolioGenie",
          "description": "AI-powered portfolio builder for developers.",
          "technologies": ["React", "Node.js", "MongoDB"],
          "githubUrl": "https://github.com/janedoe/portfoliogenie",
          "liveUrl": "https://portfoliogenie.example.com",
          "image": "https://example.com/project.png",
          "_id": "66f1a2b3c4d5e6f7a8b9c0f1"
        }
      ],
      "experience": [
        {
          "company": "Acme Corp",
          "position": "Frontend Developer",
          "description": "Built and maintained customer-facing dashboards.",
          "startDate": "2022-01-15T00:00:00.000Z",
          "endDate": "2024-06-30T00:00:00.000Z",
          "_id": "66f1a2b3c4d5e6f7a8b9c0f2"
        }
      ],
      "education": [
        {
          "institution": "State University",
          "degree": "BSc",
          "field": "Computer Science",
          "startDate": "2018-09-01T00:00:00.000Z",
          "endDate": "2022-05-20T00:00:00.000Z",
          "_id": "66f1a2b3c4d5e6f7a8b9c0f3"
        }
      ],
      "socialLinks": {
        "github": "https://github.com/janedoe",
        "linkedin": "https://linkedin.com/in/janedoe",
        "website": "https://janedoe.dev"
      },
      "_id": "66f1a2b3c4d5e6f7a8b9c0d1",
      "createdAt": "2026-11-24T10:05:00.000Z",
      "updatedAt": "2026-11-24T10:05:00.000Z",
      "id": "66f1a2b3c4d5e6f7a8b9c0d1"
    }
  }
}
```

#### Errors

| Status | When | Message |
| --- | --- | --- |
| `400` | Validation failed / invalid URL / invalid date | `Validation failed` + `errors[]` |
| `401` | Missing/invalid token | See [2.3](#23-get-current-user) |

| `500` | Unexpected failure | `Something went wrong` |

Nested validation example — `400`:

```json
{
  "success": false,
  "message": "Validation failed",
  "errors": [
    { "field": "projects[0].title", "message": "Project title is required" },
    {
      "field": "socialLinks.github",
      "message": "GitHub URL must be a valid URL starting with http:// or https://"
    }
  ]
}
```

---

### 3.2 Get my portfolios

Return all portfolios belonging to the authenticated user, newest first.

| Property | Value |
| --- | --- |
| **Method** | `GET` |
| **URL** | `/api/portfolios/my` |
| **Auth required** | **Yes** |
| **Success status** | `200 OK` |

#### Headers

```http
Authorization: Bearer <token>
```

#### Request body

None.

#### Example request

```bash
curl http://localhost:5000/api/portfolios/my \
  -H "Authorization: Bearer <TOKEN>"
```

#### Success response — `200`

```json
{
  "success": true,
  "message": "Portfolios retrieved successfully",
  "data": {
    "portfolios": [
      {
        "_id": "66f1a2b3c4d5e6f7a8b9c0d1",
        "user": "66f1a2b3c4d5e6f7a8b9c0aa",
        "fullName": "Jane Doe",
        "title": "Senior Full-Stack Developer",
        "headline": "I build delightful web products",
        "about": "Five years of experience building React and Node.js applications.",
        "profileImage": "https://example.com/avatar.png",
        "skills": ["JavaScript", "React", "Node.js", "MongoDB"],
        "projects": [],
        "experience": [],
        "education": [],
        "socialLinks": { "github": "", "linkedin": "", "website": "" },
        "createdAt": "2026-11-24T10:05:00.000Z",
        "updatedAt": "2026-11-24T10:05:00.000Z",
        "id": "66f1a2b3c4d5e6f7a8b9c0d1"
      }
    ]
  }
}
```

#### Errors

| Status | When | Message |
| --- | --- | --- |
| `401` | Missing/invalid token | See [2.3](#23-get-current-user) |
| `200` | No portfolios exist yet | Returns an empty `portfolios` array |

> An empty `portfolios` array means the user has not created any portfolios yet. The endpoint returns `200 OK`, not `404`.

---

### 3.3 Update a portfolio

Partially update one portfolio owned by the authenticated user. The portfolio is selected by its id.

| Property | Value |
| --- | --- |
| **Method** | `PUT` |
| **URL** | `/api/portfolios/:id` |
| **Auth required** | **Yes** |
| **Success status** | `200 OK` |

#### Headers

```http
Content-Type: application/json
Authorization: Bearer <token>
```

#### Request body

At least one updatable field is required. Every field is optional, but each
provided field is validated exactly like on create. When an array such as `projects`, `experience`, or `education` is supplied, each included item must contain its required fields.

| Field | Type | Notes |
| --- | --- | --- |
| `fullName` | string | 1–120 characters; cannot be blanked |
| `title` | string | 1–120 characters; cannot be blanked |
| `headline` | string | Max 160 |
| `about` | string | Max 5000 |
| `profileImage` | string | URL or `""` |
| `skills` | string[] | Replaces the whole array |
| `projects` | object[] | Replaces the whole array |
| `experience` | object[] | Replaces the whole array |
| `education` | object[] | Replaces the whole array |
| `socialLinks` | object | Replaces the whole object; omitted links are cleared |

`user`, `_id`, timestamps, and any other field are ignored.

#### Example request

```bash
curl -X PUT http://localhost:5000/api/portfolios/66f1a2b3c4d5e6f7a8b9c0d1 \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <TOKEN>" \
  -d '{
    "title": "Lead Full-Stack Engineer",
    "skills": ["TypeScript", "React", "Node.js", "MongoDB", "AWS"],
    "socialLinks": {
      "github": "https://github.com/janedoe",
      "linkedin": "https://linkedin.com/in/janedoe",
      "website": "https://janedoe.dev"
    }
  }'
```

#### Success response — `200`

```json
{
  "success": true,
  "message": "Portfolio updated successfully",
  "data": {
    "portfolio": {
      "_id": "66f1a2b3c4d5e6f7a8b9c0d1",
      "user": "66f1a2b3c4d5e6f7a8b9c0aa",
      "title": "Lead Full-Stack Engineer",
      "headline": "I build delightful web products",
      "about": "Five years of experience building React and Node.js applications.",
      "profileImage": "https://example.com/avatar.png",
      "skills": ["TypeScript", "React", "Node.js", "MongoDB", "AWS"],
      "projects": [],
      "experience": [],
      "education": [],
      "socialLinks": {
        "github": "https://github.com/janedoe",
        "linkedin": "https://linkedin.com/in/janedoe",
        "website": "https://janedoe.dev"
      },
      "createdAt": "2026-11-24T10:05:00.000Z",
      "updatedAt": "2026-11-24T10:20:00.000Z",
      "id": "66f1a2b3c4d5e6f7a8b9c0d1"
    }
  }
}
```

#### Errors

| Status | When | Message |
| --- | --- | --- |
| `400` | Empty body / no updatable fields | `No updatable fields provided. Allowed fields: title, headline, about, profileImage, skills, projects, experience, education, socialLinks` |
| `400` | Invalid values | `Validation failed` + `errors[]` |
| `401` | Missing/invalid token | See [2.3](#23-get-current-user) |
| `200` | No portfolios exist yet | Returns an empty `portfolios` array |

Empty body — `400`:

```json
{
  "success": false,
  "message": "No updatable fields provided. Allowed fields: title, headline, about, profileImage, skills, projects, experience, education, socialLinks"
}
```

> **Arrays and `socialLinks` are replaced, not merged.** Send the complete
> `projects` / `experience` / `education` arrays, and send all three social
> links, when you want to keep existing values.

---

### 3.4 Delete a portfolio

Delete one portfolio owned by the authenticated user. The portfolio is selected by its id.

| Property | Value |
| --- | --- |
| **Method** | `DELETE` |
| **URL** | `/api/portfolios/:id` |
| **Auth required** | **Yes** |
| **Success status** | `200 OK` |

#### Headers

```http
Authorization: Bearer <token>
```

#### Request body

None.

#### Example request

```bash
curl -X DELETE http://localhost:5000/api/portfolios/66f1a2b3c4d5e6f7a8b9c0d1 \
  -H "Authorization: Bearer <TOKEN>"
```

#### Success response — `200`

```json
{
  "success": true,
  "message": "Portfolio deleted successfully",
  "data": {
    "id": "66f1a2b3c4d5e6f7a8b9c0d1"
  }
}
```

#### Errors

| Status | When | Message |
| --- | --- | --- |
| `401` | Missing/invalid token | See [2.3](#23-get-current-user) |
| `400` | Malformed portfolio id | `Invalid portfolio id` |
| `404` | Portfolio does not exist or does not belong to the authenticated user | `Portfolio not found` |

> Deleting the portfolio does **not** delete the user account.

---

### 3.5 Get public portfolio

Read any portfolio by id. No authentication required — this is the endpoint a
shared public portfolio page uses.

| Property | Value |
| --- | --- |
| **Method** | `GET` |
| **URL** | `/api/portfolios/:id` |
| **Auth required** | No |
| **Success status** | `200 OK` |

#### Path parameters

| Parameter | Type | Description |
| --- | --- | --- |
| `id` | string | Portfolio `id` / `_id` (24-character ObjectId) |

#### Headers

None required.

#### Example request

```bash
curl http://localhost:5000/api/portfolios/66f1a2b3c4d5e6f7a8b9c0d1
```

#### Success response — `200`

```json
{
  "success": true,
  "message": "Public portfolio retrieved successfully",
  "data": {
    "portfolio": {
      "_id": "66f1a2b3c4d5e6f7a8b9c0d1",
      "user": {
        "_id": "66f1a2b3c4d5e6f7a8b9c0aa",
        "fullName": "Jane Doe",
        "profileImage": "",
        "githubUsername": "",
        "id": "66f1a2b3c4d5e6f7a8b9c0aa"
      },
      "title": "Senior Full-Stack Developer",
      "headline": "I build delightful web products",
      "about": "Five years of experience building React and Node.js applications.",
      "profileImage": "https://example.com/avatar.png",
      "skills": ["JavaScript", "React", "Node.js", "MongoDB"],
      "projects": [
        {
          "title": "PortfolioGenie",
          "description": "AI-powered portfolio builder for developers.",
          "technologies": ["React", "Node.js", "MongoDB"],
          "githubUrl": "https://github.com/janedoe/portfoliogenie",
          "liveUrl": "https://portfoliogenie.example.com",
          "image": "https://example.com/project.png",
          "_id": "66f1a2b3c4d5e6f7a8b9c0f1"
        }
      ],
      "experience": [],
      "education": [],
      "socialLinks": {
        "github": "https://github.com/janedoe",
        "linkedin": "https://linkedin.com/in/janedoe",
        "website": "https://janedoe.dev"
      },
      "createdAt": "2026-11-24T10:05:00.000Z",
      "updatedAt": "2026-11-24T10:20:00.000Z",
      "id": "66f1a2b3c4d5e6f7a8b9c0d1"
    }
  }
}
```

`user` contains **only** `_id`, `fullName`, `profileImage`, `githubUsername`,
and `id`. Email and password are never selected or returned.

#### Errors

| Status | When | Message |
| --- | --- | --- |
| `400` | Malformed id | `Invalid portfolio id` |
| `404` | No portfolio with that id | `Portfolio not found` |

```json
{
  "success": false,
  "message": "Portfolio not found"
}
```

---

## 4. Upload endpoint

Upload an image and receive a URL to store in `profileImage` or
`projects[].image`.

| Property | Value |
| --- | --- |
| **Method** | `POST` |
| **URL** | `/api/uploads/image` |
| **Auth required** | **Yes** |
| **Content type** | `multipart/form-data` |
| **Success status** | `201 Created` |

#### Headers

```http
Authorization: Bearer <token>
Content-Type: multipart/form-data
```

> When using Axios/`fetch`, let the browser set the multipart boundary. Do not
> manually build the `Content-Type` string without a boundary.

#### Form fields

| Field | Type | Required | Rules |
| --- | --- | --- | --- |
| `image` | file | Yes | JPEG, PNG, WEBP, or GIF; max `MAX_UPLOAD_SIZE_MB` (default 5 MB) |

#### Example request

```bash
curl -X POST http://localhost:5000/api/uploads/image \
  -H "Authorization: Bearer <TOKEN>" \
  -F "image=@C:/path/to/avatar.png"
```

#### Success response — `201`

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

Uploaded files are served publicly at `GET /uploads/<filename>` (no auth), so
they can be used directly in `<img src="...">`.

#### Errors

| Status | When | Message |
| --- | --- | --- |
| `400` | No file / wrong field | `No image provided. Send a file in the "image" field.` |
| `400` | Unsupported type | `Only JPEG, PNG, WEBP or GIF images are allowed` |
| `400` | File too large | `Image is too large. Please upload a smaller file.` |
| `401` | Missing/invalid token | See [2.3](#23-get-current-user) |

---

## 5. Health endpoint

Check that the API and database are reachable.

| Property | Value |
| --- | --- |
| **Method** | `GET` |
| **URL** | `/api/health` |
| **Auth required** | No |
| **Success status** | `200 OK` |

#### Example request

```bash
curl http://localhost:5000/api/health
```

#### Response — `200`

```json
{
  "success": true,
  "message": "PortfolioGenie API is running",
  "data": {
    "status": "ok",
    "environment": "development",
    "uptimeSeconds": 42,
    "database": "connected",
    "timestamp": "2026-11-24T13:16:54.340Z"
  }
}
```

`database` is one of `connected`, `connecting`, `disconnecting`, or
`disconnected`.

---

## 6. Data models

### 6.1 Project object

| Field | Type | Required | Rules |
| --- | --- | --- | --- |
| `title` | string | **Yes** | Max 120 |
| `description` | string | **Yes** | Max 2000 |
| `technologies` | string[] | No | Each max 40 |
| `githubUrl` | string | No | `http(s)` URL |
| `liveUrl` | string | No | `http(s)` URL |
| `image` | string | No | `http(s)` URL |
| `_id` | string | Auto | Subdocument id |

### 6.2 Experience object

| Field | Type | Required | Rules |
| --- | --- | --- | --- |
| `company` | string | **Yes** | Max 120 |
| `position` | string | **Yes** | Max 120 |
| `description` | string | No | Max 2000 |
| `startDate` | date / null | No | ISO 8601 |
| `endDate` | date / null | No | ISO 8601; `null` = present/ongoing |
| `_id` | string | Auto | Subdocument id |

### 6.3 Education object

| Field | Type | Required | Rules |
| --- | --- | --- | --- |
| `institution` | string | **Yes** | Max 160 |
| `degree` | string | **Yes** | Max 120 |
| `field` | string | No | Max 120 |
| `startDate` | date / null | No | ISO 8601 |
| `endDate` | date / null | No | ISO 8601 |
| `_id` | string | Auto | Subdocument id |

### 6.4 Portfolio document

| Field | Type | Notes |
| --- | --- | --- |
| `_id` / `id` | string | ObjectId |
| `user` | string (ObjectId) | Owner; set from the JWT. Indexed, not unique. In public responses it is an object. |
| `fullName` | string | Required, max 120 |
| `title` | string | Required, max 120 |
| `headline` | string | Default `""` |
| `about` | string | Default `""` |
| `profileImage` | string | Default `""` |
| `skills` | string[] | Default `[]` |
| `projects` | Project[] | Default `[]` |
| `experience` | Experience[] | Default `[]` |
| `education` | Education[] | Default `[]` |
| `socialLinks` | object | `{ github, linkedin, website }`, all default `""` |
| `createdAt` | string | ISO date |
| `updatedAt` | string | ISO date |

The `user` field is indexed but is not unique. This allows one account to own multiple portfolios.

### 6.5 User document

| Field | Type | Notes |
| --- | --- | --- |
| `_id` / `id` | string | ObjectId |
| `fullName` | string | Required, 2–80 |
| `email` | string | Required, unique, lowercase |
| `password` | string | Required, bcrypt hash, **never returned** |
| `profileImage` | string | Default `""` |
| `githubUsername` | string | Default `""` |
| `createdAt` | string | ISO date |
| `updatedAt` | string | ISO date |

---

## 7. Validation reference

### 7.1 Auth

| Field | Rule | Message |
| --- | --- | --- |
| `fullName` | Required | `Full name is required` |
| `fullName` | 2–80 chars | `Full name must be between 2 and 80 characters` |
| `email` | Required | `Email is required` |
| `email` | Valid email | `Please provide a valid email address` |
| `password` | Required | `Password is required` |
| `password` | 8–72 chars | `Password must be between 8 and 72 characters` |

### 7.2 Portfolio

| Field | Rule | Message |
| --- | --- | --- |
| `fullName` | Required on create | `Full name is required` |
| `title` | Required on create | `Portfolio title is required` |
| `title` | 1–120 chars | `Portfolio title must be between 1 and 120 characters` |
| `headline` | Max 160 | `Headline must be between 0 and 160 characters` |
| `about` | Max 5000 | `About must be between 0 and 5000 characters` |
| `profileImage` | URL | `Profile image URL must be a valid URL starting with http:// or https://` |
| `skills` | Array of strings | `Skills must be an array` / `Each skills entry must be between 1 and 60 characters` |
| `projects` | Array of objects | `Projects must be an array` / `Each project must be an object` |
| `projects[].title` | Required | `Project title is required` |
| `projects[].description` | Required | `Project description is required` |
| `experience[].company` | Required | `Company is required` |
| `experience[].position` | Required | `Position is required` |
| `education[].institution` | Required | `Institution is required` |
| `education[].degree` | Required | `Degree is required` |
| Any URL field | `http(s)` URL | `... must be a valid URL starting with http:// or https://` |
| Any date field | ISO 8601 | `... must be a valid ISO 8601 date, e.g. 2024-05-01` |

| Whole body | At least one field on PUT | `No updatable fields provided. Allowed fields: ...` |

### 7.3 Unknown fields

Unknown fields are ignored. Mongoose strict mode drops unknown nested paths,
and the service whitelists the top-level portfolio fields. In particular,
`user` cannot be set from a request body.

---

## 8. Error catalogue

| Status | Meaning | Typical causes |
| --- | --- | --- |
| `400` | Bad Request | Validation failure, malformed ObjectId, invalid JSON, empty PUT body, wrong upload type/size |
| `401` | Unauthorized | Missing/malformed/expired JWT, wrong login credentials, deleted user |
| `403` | Forbidden | Request origin not listed in `CLIENT_URL` |
| `404` | Not Found | Unknown route, no portfolio yet, portfolio id not found |
| `409` | Conflict | Email already registered |
| `413` | Payload Too Large | JSON body exceeds 1 MB |
| `429` | Too Many Requests | More than 30 auth attempts per 15 minutes |
| `500` | Internal Server Error | Unexpected server/database failure (details are not exposed) |

### CORS error example (`403`)

```json
{
  "success": false,
  "message": "Origin http://localhost:3000 is not allowed by CORS. Add it to CLIENT_URL."
}
```

Fix: add the exact origin to `CLIENT_URL` in `backend/.env` and restart the
server. Multiple origins are comma-separated.

### Invalid JSON example (`400`)

```json
{
  "success": false,
  "message": "Invalid JSON in request body"
}
```

### Unknown route example (`404`)

```json
{
  "success": false,
  "message": "Route GET /api/nope not found"
}
```

### Internal error example (`500`)

```json
{
  "success": false,
  "message": "Something went wrong"
}
```

---

## Quick reference

| Method | Endpoint | Auth | Body |
| --- | --- | --- | --- |
| `GET` | `/api/health` | No | — |
| `POST` | `/api/auth/register` | No | `{ fullName, email, password }` |
| `POST` | `/api/auth/login` | No | `{ email, password }` |
| `GET` | `/api/auth/me` | Yes | — |
| `POST` | `/api/portfolios` | Yes | Portfolio fields (`fullName` and `title` required) |
| `GET` | `/api/portfolios/my` | Yes | — |
| `PUT` | `/api/portfolios/:id` | Yes | Any subset of portfolio fields |
| `DELETE` | `/api/portfolios/:id` | Yes | — |
| `GET` | `/api/portfolios/:id` | No | — |
| `POST` | `/api/uploads/image` | Yes | `multipart/form-data` field `image` |
