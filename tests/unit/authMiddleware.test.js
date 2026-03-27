const jwt = require('jsonwebtoken');
const config = require('../../config/config');

jest.mock('../../services/logService', () => ({
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
}));

const { requireStep1, requireStep2, requireFullAuth } = require('../../middlewares/authMiddleware');

// Helper pour creer un mock req/res/next
const mockReqResNext = (token = null) => {
  const req = {
    headers: token ? { authorization: `Bearer ${token}` } : {},
    cookies: {},
    url: '/test',
  };
  const res = {
    status: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis(),
  };
  const next = jest.fn();
  return { req, res, next };
};

// Helper pour generer un JWT valide
const makeToken = (mfaStep) => {
  return jwt.sign(
    { userId: 1, email: 'test@test.com', username: 'testuser', mfaStep },
    config.jwt.secret,
    { expiresIn: '5m' }
  );
};

describe('authMiddleware', () => {

  describe('requireStep1', () => {
    test('passe si le token a mfaStep >= 1', () => {
      const token = makeToken(1);
      const { req, res, next } = mockReqResNext(token);

      requireStep1(req, res, next);

      expect(next).toHaveBeenCalled();
      expect(req.user).toBeDefined();
      expect(req.user.mfaStep).toBe(1);
    });

    test('refuse sans token (401)', () => {
      const { req, res, next } = mockReqResNext();

      requireStep1(req, res, next);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(next).not.toHaveBeenCalled();
    });
  });

  describe('requireStep2', () => {
    test('passe si le token a mfaStep >= 2', () => {
      const token = makeToken(2);
      const { req, res, next } = mockReqResNext(token);

      requireStep2(req, res, next);

      expect(next).toHaveBeenCalled();
      expect(req.user.mfaStep).toBe(2);
    });

    test('refuse un token step=1 (403)', () => {
      const token = makeToken(1);
      const { req, res, next } = mockReqResNext(token);

      requireStep2(req, res, next);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(next).not.toHaveBeenCalled();
    });
  });

  describe('requireFullAuth', () => {
    test('passe si le token a mfaStep = 3', () => {
      const token = makeToken(3);
      const { req, res, next } = mockReqResNext(token);

      requireFullAuth(req, res, next);

      expect(next).toHaveBeenCalled();
      expect(req.user.mfaStep).toBe(3);
    });

    test('refuse un token step=1 (403)', () => {
      const token = makeToken(1);
      const { req, res, next } = mockReqResNext(token);

      requireFullAuth(req, res, next);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ success: false })
      );
    });

    test('refuse un token step=2 (403)', () => {
      const token = makeToken(2);
      const { req, res, next } = mockReqResNext(token);

      requireFullAuth(req, res, next);

      expect(res.status).toHaveBeenCalledWith(403);
    });

    test('refuse un token invalide (401)', () => {
      const { req, res, next } = mockReqResNext('token_bidon_invalide');

      requireFullAuth(req, res, next);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(next).not.toHaveBeenCalled();
    });

    test('refuse un token expire (401)', () => {
      const token = jwt.sign(
        { userId: 1, mfaStep: 3 },
        config.jwt.secret,
        { expiresIn: '0s' } // expire immediatement
      );

      // Attendre 1 seconde pour que le token soit expire
      const { req, res, next } = mockReqResNext(token);

      requireFullAuth(req, res, next);

      expect(res.status).toHaveBeenCalledWith(401);
    });

    test('refuse un token signe avec un mauvais secret (401)', () => {
      const token = jwt.sign(
        { userId: 1, mfaStep: 3 },
        'mauvais_secret',
        { expiresIn: '5m' }
      );
      const { req, res, next } = mockReqResNext(token);

      requireFullAuth(req, res, next);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(next).not.toHaveBeenCalled();
    });
  });
});
