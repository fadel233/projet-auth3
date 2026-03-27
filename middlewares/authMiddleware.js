const jwt    = require('jsonwebtoken');
const config = require('../config/config');
const logger = require('../services/logService');

/**
 * Extraire et vérifier le JWT depuis le header Authorization ou cookie
 */
const extractToken = (req) => {
  // Priorité 1 : header Authorization: Bearer <token>
  const authHeader = req.headers['authorization'];
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.split(' ')[1];
  }
  // Priorité 2 : cookie (pour les pages HTML)
  if (req.cookies && req.cookies.mfa_token) {
    return req.cookies.mfa_token;
  }
  return null;
};

/**
 * Middleware générique : vérifie que le JWT est valide
 * ET que l'étape MFA requise est atteinte
 * @param {number} requiredStep - 1, 2 ou 3
 */
const requireMfaStep = (requiredStep) => {
  return (req, res, next) => {
    const token = extractToken(req);

    if (!token) {
      logger.warn(`Accès refusé — aucun token (route: ${req.url})`);
      return res.status(401).json({
        success: false,
        message: 'Non authentifié. Veuillez vous connecter.',
        redirectTo: '/auth/login',
      });
    }

    try {
      const decoded = jwt.verify(token, config.jwt.secret);

      // Vérifier que l'étape MFA est suffisante
      if (decoded.mfaStep < requiredStep) {
        logger.warn(
          `Accès refusé — étape MFA insuffisante (actuelle: ${decoded.mfaStep}, requise: ${requiredStep})`
        );
        return res.status(403).json({
          success: false,
          message: `Étape MFA ${requiredStep} requise.`,
          redirectTo: getRedirectForStep(decoded.mfaStep),
        });
      }

      // Attacher le payload décodé à la requête
      req.user = decoded;
      next();

    } catch (err) {
      if (err.name === 'TokenExpiredError') {
        logger.warn(`Token expiré (route: ${req.url})`);
        return res.status(401).json({
          success: false,
          message: 'Session expirée. Veuillez vous reconnecter.',
          redirectTo: '/auth/login',
        });
      }

      logger.warn(`Token invalide : ${err.message}`);
      return res.status(401).json({
        success: false,
        message: 'Token invalide.',
        redirectTo: '/auth/login',
      });
    }
  };
};

/**
 * Retourner la page de redirection selon l'étape actuelle
 */
const getRedirectForStep = (currentStep) => {
  const redirects = {
    0: '/auth/login',
    1: '/auth/otp',
    2: '/auth/schema',
  };
  return redirects[currentStep] || '/auth/login';
};

// Middlewares spécifiques 

/** Étape 1 validée (login ok) peut accéder à la page OTP */
const requireStep1 = requireMfaStep(1);

/** Étape 2 validée (OTP ok) peut accéder à la page schéma */
const requireStep2 = requireMfaStep(2);

/** Étape 3 validée (schéma ok)  peut accéder au home */
const requireFullAuth = requireMfaStep(3);

module.exports = { requireStep1, requireStep2, requireFullAuth };