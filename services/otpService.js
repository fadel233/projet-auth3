const crypto = require('crypto');
const config  = require('../config/config');
const User    = require('../models/userModel');
const logger  = require('./logService');

// Client Twilio pour l'envoi de SMS
const twilio = require('twilio');
const twilioClient = twilio(config.twilio.accountSid, config.twilio.authToken);

/**
 * Générer un code OTP numérique aléatoire
 */
const generateOtpCode = () => {
  const length = config.otp.length;
  // Génération sécurisée via crypto
  const max = Math.pow(10, length);
  const code = crypto.randomInt(0, max).toString().padStart(length, '0');
  return code;
};

/**
 * Créer, sauvegarder et "envoyer" (console) un OTP pour un user
 * @param {Object} user - objet user complet depuis la DB
 */
const sendOtp = async (user) => {
  const code      = generateOtpCode();
  const expiresAt = new Date(Date.now() + config.otp.expiresMinutes * 60 * 1000);

  await User.saveOtp(user.id, code, expiresAt);

  //Envoi du SMS via Twilio
  try {
    await twilioClient.messages.create({
      body: `Votre code de vérification est : ${code} (expire dans ${config.otp.expiresMinutes} min)`,
      from: config.twilio.phoneNumber,
      to:   user.phone,
    });
    logger.info(` SMS OTP envoyé à ${user.phone}`);
  } catch (smsErr) {
    logger.error(`Erreur envoi SMS Twilio : ${smsErr.message}`);
    throw new Error('Impossible d\'envoyer le SMS. Vérifiez le numéro de téléphone.');
  }

  return code; // retourné pour les tests unitaires
};

/**
 * Vérifier un code OTP soumis par l'utilisateur
 * @param {number} userId
 * @param {string} submittedCode
 * @returns {boolean}
 */
const verifyOtp = async (userId, submittedCode) => {
  const otpRecord = await User.getValidOtp(userId);

  if (!otpRecord) {
    logger.warn(`OTP invalide ou expiré pour user ID: ${userId}`);
    return false;
  }

  const isMatch = otpRecord.code === submittedCode.trim();

  if (isMatch) {
    await User.markOtpUsed(otpRecord.id);
    logger.info(` Étape 2 (OTP) validée pour user ID: ${userId}`);
  } else {
    logger.warn(`Code OTP incorrect pour user ID: ${userId}`);
  }

  return isMatch;
};

module.exports = { sendOtp, verifyOtp };