const request = require('supertest');
const express = require('express');
const jwt = require('jsonwebtoken');
const config = require('../../config/config');

// ===== Mocks =====

jest.mock('../../models/userModel', () => ({
  initDB: jest.fn().mockResolvedValue(),
  findByEmail: jest.fn(),
  findById: jest.fn(),
  createUser: jest.fn(),
  saveOtp: jest.fn().mockResolvedValue(),
  getValidOtp: jest.fn(),
  markOtpUsed: jest.fn().mockResolvedValue(),
}));

jest.mock('twilio', () => {
  return jest.fn(() => ({
    messages: { create: jest.fn().mockResolvedValue({ sid: 'SM_FAKE' }) },
  }));
});

jest.mock('../../services/logService', () => ({
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
}));

const User = require('../../models/userModel');
const authRoutes = require('../../routes/authRoutes');
const homeRoutes = require('../../routes/homeRoutes');

// Creer une app Express de test
const createApp = () => {
  const app = express();
  app.use(express.json());
  app.use('/auth', authRoutes);
  app.use('/', homeRoutes);
  return app;
};

// Helper pour generer un JWT
const makeToken = (mfaStep, userId = 1) => {
  return jwt.sign(
    { userId, email: 'test@test.com', username: 'testuser', mfaStep },
    config.jwt.secret,
    { expiresIn: '5m' }
  );
};

describe('Routes d\'authentification', () => {
  let app;
  const bcrypt = require('bcrypt');

  beforeAll(() => {
    app = createApp();
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ============================
  //  POST /auth/login
  // ============================
  describe('POST /auth/login', () => {
    test('retourne 400 si email manquant', async () => {
      const res = await request(app)
        .post('/auth/login')
        .send({ password: 'test' });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    test('retourne 400 si mot de passe manquant', async () => {
      const res = await request(app)
        .post('/auth/login')
        .send({ email: 'test@test.com' });

      expect(res.status).toBe(400);
    });

    test('retourne 401 si email inconnu', async () => {
      User.findByEmail.mockResolvedValue(null);

      const res = await request(app)
        .post('/auth/login')
        .send({ email: 'inconnu@test.com', password: 'password' });

      expect(res.status).toBe(401);
      expect(res.body.message).toBe('Email ou mot de passe incorrect.');
    });

    test('retourne 401 si mauvais mot de passe', async () => {
      const hash = await bcrypt.hash('bonPassword', 10);
      User.findByEmail.mockResolvedValue({
        id: 1, email: 'test@test.com', username: 'testuser',
        phone: '+33600000000', password_hash: hash,
      });

      const res = await request(app)
        .post('/auth/login')
        .send({ email: 'test@test.com', password: 'mauvaisPassword' });

      expect(res.status).toBe(401);
    });

    test('retourne 200 + token JWT step=1 si credentials corrects', async () => {
      const password = 'MonPassword1!';
      const hash = await bcrypt.hash(password, 10);
      User.findByEmail.mockResolvedValue({
        id: 1, email: 'test@test.com', username: 'testuser',
        phone: '+33600000000', password_hash: hash,
      });

      const res = await request(app)
        .post('/auth/login')
        .send({ email: 'test@test.com', password });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.token).toBeDefined();

      // Verifier le contenu du JWT
      const decoded = jwt.verify(res.body.token, config.jwt.secret);
      expect(decoded.mfaStep).toBe(1);
      expect(decoded.userId).toBe(1);
    });
  });

  // ============================
  //  POST /auth/verify-otp
  // ============================
  describe('POST /auth/verify-otp', () => {
    test('retourne 401 sans token', async () => {
      const res = await request(app)
        .post('/auth/verify-otp')
        .send({ otp: '123456' });

      expect(res.status).toBe(401);
    });

    test('retourne 400 si otp manquant', async () => {
      const token = makeToken(1);
      const res = await request(app)
        .post('/auth/verify-otp')
        .set('Authorization', `Bearer ${token}`)
        .send({});

      expect(res.status).toBe(400);
    });

    test('retourne 401 si code OTP incorrect', async () => {
      User.getValidOtp.mockResolvedValue({ id: 10, code: '123456', used: 0 });
      const token = makeToken(1);

      const res = await request(app)
        .post('/auth/verify-otp')
        .set('Authorization', `Bearer ${token}`)
        .send({ otp: '999999' });

      expect(res.status).toBe(401);
    });

    test('retourne 200 + token step=2 si OTP correct', async () => {
      User.getValidOtp.mockResolvedValue({ id: 10, code: '123456', used: 0 });
      const token = makeToken(1);

      const res = await request(app)
        .post('/auth/verify-otp')
        .set('Authorization', `Bearer ${token}`)
        .send({ otp: '123456' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      const decoded = jwt.verify(res.body.token, config.jwt.secret);
      expect(decoded.mfaStep).toBe(2);
    });
  });

  // ============================
  //  POST /auth/verify-schema
  // ============================
  describe('POST /auth/verify-schema', () => {
    test('retourne 401 sans token', async () => {
      const res = await request(app)
        .post('/auth/verify-schema')
        .send({ sequence: [0, 1, 2, 3] });

      expect(res.status).toBe(401);
    });

    test('retourne 403 avec un token step=1 (etape insuffisante)', async () => {
      const token = makeToken(1);
      const res = await request(app)
        .post('/auth/verify-schema')
        .set('Authorization', `Bearer ${token}`)
        .send({ sequence: [0, 1, 2, 3] });

      expect(res.status).toBe(403);
    });

    test('retourne 400 si sequence manquante', async () => {
      const token = makeToken(2);
      const res = await request(app)
        .post('/auth/verify-schema')
        .set('Authorization', `Bearer ${token}`)
        .send({});

      expect(res.status).toBe(400);
    });

    test('retourne 401 si schema incorrect', async () => {
      const schemaHash = await bcrypt.hash('0-1-2-3', 10);
      User.findById.mockResolvedValue({
        id: 1, schema_hash: schemaHash,
      });
      const token = makeToken(2);

      const res = await request(app)
        .post('/auth/verify-schema')
        .set('Authorization', `Bearer ${token}`)
        .send({ sequence: [4, 5, 6, 7] });

      expect(res.status).toBe(401);
    });

    test('retourne 200 + token step=3 si schema correct', async () => {
      const sequence = [0, 1, 2, 3];
      const schemaHash = await bcrypt.hash('0-1-2-3', 10);
      User.findById.mockResolvedValue({
        id: 1, schema_hash: schemaHash,
      });
      const token = makeToken(2);

      const res = await request(app)
        .post('/auth/verify-schema')
        .set('Authorization', `Bearer ${token}`)
        .send({ sequence });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      const decoded = jwt.verify(res.body.token, config.jwt.secret);
      expect(decoded.mfaStep).toBe(3);
    });
  });

  // ============================
  //  POST /auth/register
  // ============================
  describe('POST /auth/register', () => {
    test('retourne 400 si champs manquants', async () => {
      const res = await request(app)
        .post('/auth/register')
        .send({ username: 'test' });

      expect(res.status).toBe(400);
    });

    test('retourne 400 si username invalide', async () => {
      const res = await request(app)
        .post('/auth/register')
        .send({
          username: 'a b',
          email: 'test@test.com',
          phone: '+33600000000',
          password: 'Password1!',
          sequence: [0, 1, 2, 3],
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('Username invalide');
    });

    test('retourne 400 si mot de passe trop court', async () => {
      const res = await request(app)
        .post('/auth/register')
        .send({
          username: 'testuser',
          email: 'test@test.com',
          phone: '+33600000000',
          password: '123',
          sequence: [0, 1, 2, 3],
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('8 caractères');
    });

    test('retourne 400 si schema trop court', async () => {
      const res = await request(app)
        .post('/auth/register')
        .send({
          username: 'testuser',
          email: 'test@test.com',
          phone: '+33600000000',
          password: 'Password1!',
          sequence: [0, 1],
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('4 points');
    });

    test('retourne 201 si inscription reussie', async () => {
      User.createUser.mockResolvedValue(42);

      const res = await request(app)
        .post('/auth/register')
        .send({
          username: 'newuser',
          email: 'new@test.com',
          phone: '+33600000000',
          password: 'SecurePass1!',
          sequence: [0, 4, 8, 5],
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(User.createUser).toHaveBeenCalledTimes(1);
    });
  });

  // ============================
  //  Routes protegees /home
  // ============================
  describe('Routes protegees /home', () => {
    test('GET /home/info retourne 401 sans token', async () => {
      const res = await request(app).get('/home/info');
      expect(res.status).toBe(401);
    });

    test('GET /home/info retourne 403 avec token step=2', async () => {
      const token = makeToken(2);
      const res = await request(app)
        .get('/home/info')
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(403);
    });

    test('GET /home/info retourne 200 avec token step=3', async () => {
      const token = makeToken(3);
      const res = await request(app)
        .get('/home/info')
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.user.username).toBe('testuser');
    });

    test('POST /auth/logout retourne 200 avec token step=3', async () => {
      const token = makeToken(3);
      const res = await request(app)
        .post('/auth/logout')
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(200);
      expect(res.body.message).toContain('Déconnexion');
    });

    test('POST /home/operation retourne 200 avec token step=3', async () => {
      const token = makeToken(3);
      const res = await request(app)
        .post('/home/operation')
        .set('Authorization', `Bearer ${token}`)
        .send({ type: 'test_operation' });
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });
  });
});
