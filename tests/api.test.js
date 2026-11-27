const fs = require('fs');
const path = require('path');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');

const app = require('../src/app');
const User = require('../src/models/User');

const API = '/api';

const validUser = {
  fullName: 'Jane Doe',
  email: 'jane@example.com',
  password: 'Password123',
};

const validPortfolio = {
  title: 'Senior Full-Stack Developer',
  headline: 'I build delightful web products',
  about: 'Five years of experience building React and Node.js applications.',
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
      description: 'Built and maintained customer-facing dashboards.',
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

/** Registers a user and returns { token, user }. */
const registerUser = async (overrides = {}) => {
  const payload = { ...validUser, ...overrides };
  const response = await request(app).post(`${API}/auth/register`).send(payload);

  if (response.status !== 201) {
    throw new Error(`Registration failed (${response.status}): ${JSON.stringify(response.body)}`);
  }

  return { token: response.body.data.token, user: response.body.data.user, password: payload.password };
};

const authHeader = (token) => ({ Authorization: `Bearer ${token}` });

describe('PortfolioGenie API', () => {
  describe('GET /api/health', () => {
    it('reports that the API and database are healthy', async () => {
      const res = await request(app).get(`${API}/health`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('ok');
      expect(res.body.data.database).toBe('connected');
    });
  });

  describe('POST /api/auth/register', () => {
    it('creates an account, returns a JWT and never returns the password', async () => {
      const res = await request(app).post(`${API}/auth/register`).send(validUser);

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.token).toEqual(expect.any(String));
      expect(res.body.data.user.email).toBe(validUser.email);
      expect(res.body.data.user.fullName).toBe(validUser.fullName);
      expect(res.body.data.user).toHaveProperty('id');
      expect(res.body.data.user).not.toHaveProperty('password');
      expect(JSON.stringify(res.body)).not.toContain(validUser.password);

      // Stored password is a bcrypt hash, not plain text.
      const stored = await User.findOne({ email: validUser.email }).select('+password');
      expect(stored.password).not.toBe(validUser.password);
      expect(stored.password.startsWith('$2')).toBe(true);
      await expect(bcrypt.compare(validUser.password, stored.password)).resolves.toBe(true);
    });

    it('normalizes the email to lowercase', async () => {
      const res = await request(app)
        .post(`${API}/auth/register`)
        .send({ ...validUser, email: 'Jane.Doe@Example.COM' });

      expect(res.status).toBe(201);
      expect(res.body.data.user.email).toBe('jane.doe@example.com');
    });

    it('rejects a duplicate email (case-insensitive) with 409', async () => {
      await registerUser();

      const res = await request(app)
        .post(`${API}/auth/register`)
        .send({ ...validUser, email: 'JANE@example.com' });

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/already exists/i);
      expect(res.body.errors[0].field).toBe('email');
    });

    it('rejects missing fields with 400 and per-field errors', async () => {
      const res = await request(app).post(`${API}/auth/register`).send({});

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.errors.map((error) => error.field)).toEqual(
        expect.arrayContaining(['fullName', 'email', 'password'])
      );
    });

    it('rejects an invalid email and a short password', async () => {
      const res = await request(app)
        .post(`${API}/auth/register`)
        .send({ fullName: 'Jane Doe', email: 'not-an-email', password: 'short' });

      expect(res.status).toBe(400);
      const fields = res.body.errors.map((error) => error.field);
      expect(fields).toContain('email');
      expect(fields).toContain('password');
    });
  });

  describe('POST /api/auth/login', () => {
    it('logs in with valid credentials', async () => {
      await registerUser();

      const res = await request(app)
        .post(`${API}/auth/login`)
        .send({ email: validUser.email, password: validUser.password });

      expect(res.status).toBe(200);
      expect(res.body.data.token).toEqual(expect.any(String));
      expect(res.body.data.user.email).toBe(validUser.email);
      expect(res.body.data.user).not.toHaveProperty('password');
    });

    it('rejects a wrong password with 401', async () => {
      await registerUser();

      const res = await request(app)
        .post(`${API}/auth/login`)
        .send({ email: validUser.email, password: 'WrongPassword123' });

      expect(res.status).toBe(401);
      expect(res.body.message).toBe('Invalid email or password');
    });

    it('rejects an unknown email with the same generic 401 message', async () => {
      const res = await request(app)
        .post(`${API}/auth/login`)
        .send({ email: 'nobody@example.com', password: 'Password123' });

      expect(res.status).toBe(401);
      expect(res.body.message).toBe('Invalid email or password');
    });
  });

  describe('GET /api/auth/me', () => {
    it('rejects requests without a token', async () => {
      const res = await request(app).get(`${API}/auth/me`);

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('rejects a malformed token', async () => {
      const res = await request(app).get(`${API}/auth/me`).set('Authorization', 'Bearer not-a-token');

      expect(res.status).toBe(401);
      expect(res.body.message).toMatch(/invalid/i);
    });

    it('rejects an expired token', async () => {
      const { user } = await registerUser();
      const expired = jwt.sign({ id: user.id }, process.env.JWT_SECRET, { expiresIn: '-1s' });

      const res = await request(app).get(`${API}/auth/me`).set(authHeader(expired));

      expect(res.status).toBe(401);
      expect(res.body.message).toMatch(/expired/i);
    });

    it('returns the authenticated user', async () => {
      const { token, user } = await registerUser();

      const res = await request(app).get(`${API}/auth/me`).set(authHeader(token));

      expect(res.status).toBe(200);
      expect(res.body.data.user.id).toBe(user.id);
      expect(res.body.data.user.email).toBe(validUser.email);
      expect(res.body.data.user).not.toHaveProperty('password');
    });
  });

  describe('Portfolio endpoints', () => {
    it('protects every private endpoint', async () => {
      const create = await request(app).post(`${API}/portfolios`).send(validPortfolio);
      const getMe = await request(app).get(`${API}/portfolios/me`);
      const update = await request(app).put(`${API}/portfolios/me`).send({ title: 'Hacked' });
      const remove = await request(app).delete(`${API}/portfolios/me`);

      [create, getMe, update, remove].forEach((res) => {
        expect(res.status).toBe(401);
        expect(res.body.success).toBe(false);
      });
    });

    it('creates a portfolio for the authenticated user', async () => {
      const { token, user } = await registerUser();

      const res = await request(app)
        .post(`${API}/portfolios`)
        .set(authHeader(token))
        .send(validPortfolio);

      expect(res.status).toBe(201);
      expect(res.body.data.portfolio.title).toBe(validPortfolio.title);
      expect(res.body.data.portfolio.user).toBe(user.id);
      expect(res.body.data.portfolio.projects[0].title).toBe('PortfolioGenie');
      expect(res.body.data.portfolio.experience[0].startDate).toBe('2022-01-15T00:00:00.000Z');
      expect(res.body.data.portfolio.skills).toEqual(validPortfolio.skills);
    });

    it('prevents a second portfolio for the same user with 409', async () => {
      const { token } = await registerUser();

      await request(app).post(`${API}/portfolios`).set(authHeader(token)).send(validPortfolio);
      const res = await request(app)
        .post(`${API}/portfolios`)
        .set(authHeader(token))
        .send({ ...validPortfolio, title: 'Second portfolio' });

      expect(res.status).toBe(409);
    });

    it('ignores a user id supplied in the body (ownership comes from the JWT)', async () => {
      const owner = await registerUser();
      const attacker = await registerUser({
        fullName: 'Mallory',
        email: 'mallory@example.com',
      });

      const res = await request(app)
        .post(`${API}/portfolios`)
        .set(authHeader(attacker.token))
        .send({ ...validPortfolio, user: owner.user.id });

      expect(res.status).toBe(201);
      expect(res.body.data.portfolio.user).toBe(attacker.user.id);

      // The victim still has no portfolio.
      const victim = await request(app).get(`${API}/portfolios/me`).set(authHeader(owner.token));
      expect(victim.status).toBe(404);
    });

    it('returns 404 from GET /me when the user has no portfolio yet', async () => {
      const { token } = await registerUser();

      const res = await request(app).get(`${API}/portfolios/me`).set(authHeader(token));

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/create one first/i);
    });

    it('returns the authenticated user portfolio', async () => {
      const { token, user } = await registerUser();
      await request(app).post(`${API}/portfolios`).set(authHeader(token)).send(validPortfolio);

      const res = await request(app).get(`${API}/portfolios/me`).set(authHeader(token));

      expect(res.status).toBe(200);
      expect(res.body.message).toBe('Portfolio retrieved successfully');
      expect(res.body.data.portfolio.user).toBe(user.id);
    });

    it('updates only provided fields and revalidates the merged document', async () => {
      const { token } = await registerUser();
      await request(app).post(`${API}/portfolios`).set(authHeader(token)).send(validPortfolio);

      const res = await request(app)
        .put(`${API}/portfolios/me`)
        .set(authHeader(token))
        .send({ title: 'Lead Engineer', skills: ['TypeScript', 'Node.js'] });

      expect(res.status).toBe(200);
      expect(res.body.data.portfolio.title).toBe('Lead Engineer');
      expect(res.body.data.portfolio.skills).toEqual(['TypeScript', 'Node.js']);
      expect(res.body.data.portfolio.headline).toBe(validPortfolio.headline);
    });

    it('rejects an empty update body', async () => {
      const { token } = await registerUser();
      await request(app).post(`${API}/portfolios`).set(authHeader(token)).send(validPortfolio);

      const res = await request(app).put(`${API}/portfolios/me`).set(authHeader(token)).send({});

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/no updatable fields/i);
    });

    it('rejects invalid nested data', async () => {
      const { token } = await registerUser();

      const res = await request(app)
        .post(`${API}/portfolios`)
        .set(authHeader(token))
        .send({
          ...validPortfolio,
          projects: [{ description: 'Missing a title' }],
          socialLinks: { github: 'not-a-url' },
        });

      expect(res.status).toBe(400);
      const fields = res.body.errors.map((error) => error.field);
      expect(fields).toEqual(expect.arrayContaining(['projects[0].title', 'socialLinks.github']));
    });

    it('rejects an experience end date before its start date', async () => {
      const { token } = await registerUser();

      const res = await request(app)
        .post(`${API}/portfolios`)
        .set(authHeader(token))
        .send({
          ...validPortfolio,
          experience: [
            {
              company: 'Acme Corp',
              position: 'Developer',
              startDate: '2024-01-01',
              endDate: '2023-01-01',
            },
          ],
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toBe('Validation failed');
      expect(
        res.body.errors.some((error) => /End date cannot be earlier than start date/.test(error.message))
      ).toBe(true);
    });

    it('never lets a user read or modify another user portfolio through /me', async () => {
      const alice = await registerUser();
      const bob = await registerUser({ fullName: 'Bob Smith', email: 'bob@example.com' });

      await request(app)
        .post(`${API}/portfolios`)
        .set(authHeader(alice.token))
        .send({ ...validPortfolio, title: 'Alice portfolio' });

      // Bob has no portfolio of his own.
      const bobGet = await request(app).get(`${API}/portfolios/me`).set(authHeader(bob.token));
      expect(bobGet.status).toBe(404);

      // Bob cannot update Alice's portfolio by pretending to own it.
      const bobUpdate = await request(app)
        .put(`${API}/portfolios/me`)
        .set(authHeader(bob.token))
        .send({ title: 'Bob was here', user: alice.user.id });
      expect(bobUpdate.status).toBe(404);

      const aliceGet = await request(app).get(`${API}/portfolios/me`).set(authHeader(alice.token));
      expect(aliceGet.body.data.portfolio.title).toBe('Alice portfolio');
    });

    it('serves a public portfolio without private account data', async () => {
      const { token, user } = await registerUser();
      const created = await request(app)
        .post(`${API}/portfolios`)
        .set(authHeader(token))
        .send(validPortfolio);
      const portfolioId = created.body.data.portfolio.id;

      const res = await request(app).get(`${API}/portfolios/${portfolioId}`);

      expect(res.status).toBe(200);
      expect(res.body.data.portfolio.title).toBe(validPortfolio.title);
      expect(res.body.data.portfolio.user.fullName).toBe(validUser.fullName);
      expect(res.body.data.portfolio.user.id).toBe(user.id);
      expect(res.body.data.portfolio.user).not.toHaveProperty('email');
      expect(res.body.data.portfolio.user).not.toHaveProperty('password');

      const raw = JSON.stringify(res.body);
      expect(raw).not.toContain(validUser.email);
      expect(raw).not.toContain('$2b$');
    });

    it('returns 404 for a missing portfolio and 400 for a malformed id', async () => {
      const missing = await request(app).get(`${API}/portfolios/507f1f77bcf86cd799439011`);
      expect(missing.status).toBe(404);

      const malformed = await request(app).get(`${API}/portfolios/not-an-object-id`);
      expect(malformed.status).toBe(400);
      expect(malformed.body.message).toMatch(/invalid portfolio id/i);
    });

    it('deletes only the authenticated user portfolio', async () => {
      const { token } = await registerUser();
      await request(app).post(`${API}/portfolios`).set(authHeader(token)).send(validPortfolio);

      const del = await request(app).delete(`${API}/portfolios/me`).set(authHeader(token));
      expect(del.status).toBe(200);
      expect(del.body.message).toBe('Portfolio deleted successfully');

      const after = await request(app).get(`${API}/portfolios/me`).set(authHeader(token));
      expect(after.status).toBe(404);

      const again = await request(app).delete(`${API}/portfolios/me`).set(authHeader(token));
      expect(again.status).toBe(404);
    });
  });

  describe('POST /api/uploads/image', () => {
    const pngBuffer = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
      'base64'
    );

    it('requires authentication', async () => {
      const res = await request(app).post(`${API}/uploads/image`).attach('image', pngBuffer, 'a.png');

      expect(res.status).toBe(401);
    });

    it('stores an image and returns its URL', async () => {
      const { token } = await registerUser();

      const res = await request(app)
        .post(`${API}/uploads/image`)
        .set(authHeader(token))
        .attach('image', pngBuffer, { filename: 'avatar.png', contentType: 'image/png' });

      expect(res.status).toBe(201);
      expect(res.body.data.url).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/uploads\/.+\.png$/);
      expect(res.body.data.path).toMatch(/^\/uploads\/.+\.png$/);

      const stored = path.join(__dirname, '..', res.body.data.path);
      expect(fs.existsSync(stored)).toBe(true);
      fs.unlinkSync(stored);
    });

    it('rejects non-image files', async () => {
      const { token } = await registerUser();

      const res = await request(app)
        .post(`${API}/uploads/image`)
        .set(authHeader(token))
        .attach('image', Buffer.from('hello'), { filename: 'note.txt', contentType: 'text/plain' });

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/only jpeg, png/i);
    });
  });

  describe('CORS', () => {
    it('allows the configured frontend origin', async () => {
      const res = await request(app)
        .get(`${API}/health`)
        .set('Origin', 'http://localhost:5173');

      expect(res.status).toBe(200);
      expect(res.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    });

    it('rejects an origin that is not in CLIENT_URL', async () => {
      const res = await request(app)
        .get(`${API}/health`)
        .set('Origin', 'http://evil.example.com');

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/not allowed by CORS/i);
    });
  });

  describe('Unknown routes', () => {
    it('returns a consistent 404 envelope', async () => {
      const res = await request(app).get('/api/does-not-exist');

      expect(res.status).toBe(404);
      expect(res.body).toEqual({
        success: false,
        message: 'Route GET /api/does-not-exist not found',
      });
    });
  });
});
