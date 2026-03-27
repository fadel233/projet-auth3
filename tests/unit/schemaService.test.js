const { normalizeSequence, hashSchema, verifySchema } = require('../../services/schemaService');

// Mock du logger pour éviter les logs pendant les tests
jest.mock('../../services/logService', () => ({
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
}));

describe('schemaService', () => {

  describe('normalizeSequence', () => {
    test('transforme un tableau en chaine separee par des tirets', () => {
      expect(normalizeSequence([0, 4, 8, 5, 2])).toBe('0-4-8-5-2');
    });

    test('fonctionne avec exactement 4 points', () => {
      expect(normalizeSequence([1, 2, 3, 4])).toBe('1-2-3-4');
    });

    test('fonctionne avec 9 points (tous les points)', () => {
      expect(normalizeSequence([0, 1, 2, 3, 4, 5, 6, 7, 8])).toBe('0-1-2-3-4-5-6-7-8');
    });

    test('refuse un tableau de moins de 4 points', () => {
      expect(() => normalizeSequence([1, 2, 3])).toThrow('Le schéma doit contenir au moins 4 points');
    });

    test('refuse un tableau vide', () => {
      expect(() => normalizeSequence([])).toThrow('Le schéma doit contenir au moins 4 points');
    });

    test('refuse une valeur non-tableau', () => {
      expect(() => normalizeSequence('0-4-8')).toThrow('Le schéma doit contenir au moins 4 points');
    });

    test('refuse null', () => {
      expect(() => normalizeSequence(null)).toThrow('Le schéma doit contenir au moins 4 points');
    });
  });

  describe('hashSchema', () => {
    test('retourne un hash bcrypt valide', async () => {
      const hash = await hashSchema([0, 1, 2, 3]);
      expect(hash).toMatch(/^\$2[aby]\$\d{2}\$/);
    });

    test('deux hash du meme schema sont differents (salt unique)', async () => {
      const hash1 = await hashSchema([0, 1, 2, 3]);
      const hash2 = await hashSchema([0, 1, 2, 3]);
      expect(hash1).not.toBe(hash2);
    });
  });

  describe('verifySchema', () => {
    test('valide un schema correct', async () => {
      const sequence = [0, 4, 8, 5, 2];
      const hash = await hashSchema(sequence);
      const result = await verifySchema(sequence, hash);
      expect(result).toBe(true);
    });

    test('refuse un schema incorrect', async () => {
      const hash = await hashSchema([0, 4, 8, 5, 2]);
      const result = await verifySchema([0, 1, 2, 3, 4], hash);
      expect(result).toBe(false);
    });

    test('refuse un schema trop court', async () => {
      const hash = await hashSchema([0, 4, 8, 5]);
      const result = await verifySchema([0, 4], hash);
      expect(result).toBe(false);
    });

    test('refuse un schema avec ordre different', async () => {
      const hash = await hashSchema([0, 1, 2, 3]);
      const result = await verifySchema([3, 2, 1, 0], hash);
      expect(result).toBe(false);
    });
  });
});
