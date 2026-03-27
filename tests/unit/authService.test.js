const bcrypt = require('bcrypt');

// Mock des dependances avant l'import
jest.mock('../../models/userModel', () => ({
  findByEmail: jest.fn(),
  createUser: jest.fn(),
}));
jest.mock('../../services/logService', () => ({
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
}));

const authService = require('../../services/authService');
const User = require('../../models/userModel');

describe('authService', () => {

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('hashPassword', () => {
    test('retourne un hash bcrypt valide', async () => {
      const hash = await authService.hashPassword('monMotDePasse');
      expect(hash).toMatch(/^\$2[aby]\$\d{2}\$/);
    });

    test('le hash correspond au mot de passe original', async () => {
      const password = 'Test1234!';
      const hash = await authService.hashPassword(password);
      const match = await bcrypt.compare(password, hash);
      expect(match).toBe(true);
    });

    test('le hash ne correspond pas a un autre mot de passe', async () => {
      const hash = await authService.hashPassword('Test1234!');
      const match = await bcrypt.compare('AutreMotDePasse', hash);
      expect(match).toBe(false);
    });
  });

  describe('verifyCredentials', () => {
    test('retourne le user si email et mot de passe corrects', async () => {
      const password = 'password123';
      const hash = await bcrypt.hash(password, 10);
      const fakeUser = { id: 1, email: 'test@test.com', username: 'testuser', password_hash: hash };

      User.findByEmail.mockResolvedValue(fakeUser);

      const result = await authService.verifyCredentials('test@test.com', password);
      expect(result).toEqual(fakeUser);
      expect(User.findByEmail).toHaveBeenCalledWith('test@test.com');
    });

    test('retourne null si email inconnu', async () => {
      User.findByEmail.mockResolvedValue(null);

      const result = await authService.verifyCredentials('inconnu@test.com', 'password');
      expect(result).toBeNull();
    });

    test('retourne null si mot de passe incorrect', async () => {
      const hash = await bcrypt.hash('bonPassword', 10);
      User.findByEmail.mockResolvedValue({ id: 1, email: 'test@test.com', password_hash: hash });

      const result = await authService.verifyCredentials('test@test.com', 'mauvaisPassword');
      expect(result).toBeNull();
    });
  });

  describe('registerUser', () => {
    test('cree un utilisateur et retourne son ID', async () => {
      User.createUser.mockResolvedValue(42);

      const userId = await authService.registerUser({
        username: 'newuser',
        email: 'new@test.com',
        phone: '+33612345678',
        password: 'SecurePass1!',
        schemaHash: '$2b$12$fakehash',
      });

      expect(userId).toBe(42);
      expect(User.createUser).toHaveBeenCalledTimes(1);
      // Verifier que le mot de passe a ete hashe (pas en clair)
      const callArgs = User.createUser.mock.calls[0][0];
      expect(callArgs.password_hash).toMatch(/^\$2[aby]\$\d{2}\$/);
      expect(callArgs.password_hash).not.toBe('SecurePass1!');
    });
  });
});
