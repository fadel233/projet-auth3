// Mock de Twilio avant tout import
jest.mock('twilio', () => {
  const mockCreate = jest.fn().mockResolvedValue({ sid: 'SM_FAKE_SID' });
  return jest.fn(() => ({
    messages: { create: mockCreate },
  }));
});

jest.mock('../../models/userModel', () => ({
  saveOtp: jest.fn().mockResolvedValue(),
  getValidOtp: jest.fn(),
  markOtpUsed: jest.fn().mockResolvedValue(),
}));

jest.mock('../../services/logService', () => ({
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
}));

const otpService = require('../../services/otpService');
const User = require('../../models/userModel');

describe('otpService', () => {

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('sendOtp', () => {
    test('genere un OTP, le sauvegarde et envoie un SMS', async () => {
      const fakeUser = { id: 1, phone: '+33612345678', email: 'test@test.com' };

      const code = await otpService.sendOtp(fakeUser);

      // Le code doit etre une chaine de 6 chiffres
      expect(code).toMatch(/^\d{6}$/);
      // saveOtp doit avoir ete appele
      expect(User.saveOtp).toHaveBeenCalledTimes(1);
      expect(User.saveOtp).toHaveBeenCalledWith(1, code, expect.any(Date));
    });

    test('genere un code de 6 chiffres', async () => {
      const fakeUser = { id: 2, phone: '+33600000000' };
      const code = await otpService.sendOtp(fakeUser);
      expect(code.length).toBe(6);
      expect(Number(code)).toBeGreaterThanOrEqual(0);
      expect(Number(code)).toBeLessThan(1000000);
    });
  });

  describe('verifyOtp', () => {
    test('retourne true si le code OTP est correct', async () => {
      User.getValidOtp.mockResolvedValue({ id: 10, code: '123456', used: 0 });

      const result = await otpService.verifyOtp(1, '123456');

      expect(result).toBe(true);
      expect(User.markOtpUsed).toHaveBeenCalledWith(10);
    });

    test('retourne false si le code OTP est incorrect', async () => {
      User.getValidOtp.mockResolvedValue({ id: 10, code: '123456', used: 0 });

      const result = await otpService.verifyOtp(1, '999999');

      expect(result).toBe(false);
      expect(User.markOtpUsed).not.toHaveBeenCalled();
    });

    test('retourne false si aucun OTP valide en base', async () => {
      User.getValidOtp.mockResolvedValue(null);

      const result = await otpService.verifyOtp(1, '123456');

      expect(result).toBe(false);
    });

    test('gere les espaces dans le code soumis', async () => {
      User.getValidOtp.mockResolvedValue({ id: 10, code: '123456', used: 0 });

      const result = await otpService.verifyOtp(1, ' 123456 ');

      expect(result).toBe(true);
    });
  });
});
