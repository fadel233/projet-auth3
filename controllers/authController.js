const jwt = require('jsonwebtoken');
const config = require('../config/config');
const authService = require('../services/authService');
const otpService = require('../services/otpService');
const schemaService = require('../services/schemaService');
const logger = require('../services/logService');
const path = require('path');

// Helper : générer un JWT avec étape MFA 
const generateToken = (userId, email, username, mfaStep) => {
  return jwt.sign(
    { userId, email, username, mfaStep },
    config.jwt.secret,
    { expiresIn: config.jwt.expiresIn }
  );
};

// Afficher les pages HTML 
const showLogin = (req, res) => res.sendFile(path.join(__dirname, '../views/login.html'));
const showOtp = (req, res) => res.sendFile(path.join(__dirname, '../views/otp.html'));
const showSchema = (req, res) => res.sendFile(path.join(__dirname, '../views/schema.html'));
const showRegister = (req, res) => res.sendFile(path.join(__dirname, '../views/register.html'));

// POST /auth/login
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email et mot de passe requis.',
      });
    }

    const user = await authService.verifyCredentials(email, password);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Email ou mot de passe incorrect.',
      });
    }

    // Étape 1 validée → envoyer OTP
    await otpService.sendOtp(user);

    // JWT étape 1
    const token = generateToken(user.id, user.email, user.username, 1);

    return res.status(200).json({
      success: true,
      message: 'Identifiants corrects. Code OTP envoyé.',
      token,
      nextStep: '/auth/otp',
    });

  } catch (err) {
    logger.error(`Erreur login : ${err.message}`);
    return res.status(500).json({ success: false, message: 'Erreur serveur.' });
  }
};

// POST /auth/verify-otp 
const verifyOtp = async (req, res) => {
  try {
    const { otp } = req.body;
    const { userId, username } = req.user; // injecté par authMiddleware

    if (!otp) {
      return res.status(400).json({ success: false, message: 'Code OTP requis.' });
    }

    const isValid = await otpService.verifyOtp(userId, otp);

    if (!isValid) {
      return res.status(401).json({
        success: false,
        message: 'Code OTP incorrect ou expiré.',
      });
    }

    // Étape 2 validée
    const token = generateToken(userId, req.user.email, username, 2);

    return res.status(200).json({
      success: true,
      message: 'OTP validé.',
      token,
      nextStep: '/auth/schema',
    });

  } catch (err) {
    logger.error(`Erreur verify-otp : ${err.message}`);
    return res.status(500).json({ success: false, message: 'Erreur serveur.' });
  }
};

// POST /auth/verify-schema 
const verifySchema = async (req, res) => {
  try {
    const { sequence } = req.body; // ex: [0, 4, 8, 5, 2]
    const { userId, username } = req.user;

    if (!sequence || !Array.isArray(sequence)) {
      return res.status(400).json({
        success: false,
        message: 'Séquence de schéma requise.',
      });
    }

    // Récupérer le hash du schéma en base
    const User = require('../models/userModel');
    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({ success: false, message: 'Utilisateur introuvable.' });
    }

    const isValid = await schemaService.verifySchema(sequence, user.schema_hash);

    if (!isValid) {
      return res.status(401).json({
        success: false,
        message: 'Schéma incorrect.',
      });
    }

    // Étape 3 validée → authentification complète !
    const token = generateToken(userId, req.user.email, username, 3);

    return res.status(200).json({
      success: true,
      message: '🎉 Authentification MFA complète !',
      token,
      nextStep: '/home',
    });

  } catch (err) {
    logger.error(`Erreur verify-schema : ${err.message}`);
    return res.status(500).json({ success: false, message: 'Erreur serveur.' });
  }
};

//POST /auth/register 
const register = async (req, res) => {
  try {
    const { username, email, phone, password, sequence } = req.body;

    // Validation des champs
    if (!username || !email || !phone || !password || !sequence) {
      return res.status(400).json({
        success: false,
        message: 'Tous les champs sont requis (username, email, phone, password, sequence).',
      });
    }

    if (!/^[a-zA-Z0-9_]{3,50}$/.test(username)) {
      return res.status(400).json({
        success: false,
        message: 'Username invalide (3-50 caractères, lettres/chiffres/_).',
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        message: 'Le mot de passe doit faire au moins 8 caractères.',
      });
    }

    if (!Array.isArray(sequence) || sequence.length < 4) {
      return res.status(400).json({
        success: false,
        message: 'Le schéma doit contenir au moins 4 points.',
      });
    }

    // Hasher le schéma
    const schemaHash = await schemaService.hashSchema(sequence);

    // Créer l'utilisateur (authService gère le hash du mot de passe)
    const userId = await authService.registerUser({
      username,
      email,
      phone,
      password,
      schemaHash,
    });

    logger.info(`Inscription réussie — user: ${username} (ID: ${userId})`);

    return res.status(201).json({
      success: true,
      message: 'Compte créé avec succès ! Vous pouvez maintenant vous connecter.',
      redirectTo: '/auth/login',
    });

  } catch (err) {
    // Doublon username ou email
    if (err.code === 'ER_DUP_ENTRY') {
      const field = err.message.includes('username') ? 'username' : 'email';
      return res.status(409).json({
        success: false,
        message: `Ce ${field} est déjà utilisé.`,
      });
    }

    logger.error(`Erreur inscription : ${err.message}`);
    return res.status(500).json({ success: false, message: 'Erreur serveur.' });
  }
};

module.exports = { showLogin, showOtp, showSchema, showRegister, login, verifyOtp, verifySchema, register };