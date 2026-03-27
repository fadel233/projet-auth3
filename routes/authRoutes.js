const express        = require('express');
const router         = express.Router();
const authController = require('../controllers/authController');
const { requireStep1, requireStep2 } = require('../middlewares/authMiddleware');

// Pages HTML 
router.get('/login',    authController.showLogin);
router.get('/otp',      authController.showOtp);
router.get('/schema',   authController.showSchema);
router.get('/register', authController.showRegister);

// API endpoints 

// Inscription (aucun middleware, point d'entrée)
router.post('/register', authController.register);

// Étape 1 : Login (aucun middleware, point d'entrée)
router.post('/login', authController.login);

// Étape 2 : Vérification OTP (nécessite étape 1 validée)
router.post('/verify-otp', requireStep1, authController.verifyOtp);

// Étape 3 : Vérification schéma (nécessite étape 2 validée)
router.post('/verify-schema', requireStep2, authController.verifySchema);

module.exports = router;