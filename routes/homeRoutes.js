const express = require('express');
const router = express.Router();
const homeController = require('../controllers/homeController');
const { requireFullAuth } = require('../middlewares/authMiddleware');

// La page HTML est servie sans middleware (le JS gère la vérification du token)
router.get('/home', homeController.showHome);

// Les routes API nécessitent une auth MFA complète (étape 3)
router.get('/home/info', requireFullAuth, homeController.getUserInfo);
router.post('/home/operation', requireFullAuth, homeController.doOperation);
router.get('/home/logs-page', homeController.showLogs);
router.get('/home/logs', requireFullAuth, homeController.getLogs);
router.post('/auth/logout', requireFullAuth, homeController.logout);

// Redirection racine → login
router.get('/', (req, res) => res.redirect('/auth/login'));

module.exports = router;