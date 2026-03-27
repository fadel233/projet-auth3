require('dotenv').config();

const express = require('express');
const path = require('path');
const config = require('./config/config');
const logger = require('./services/logService');
const { initDB } = require('./models/userModel');

//Routes  
const authRoutes = require('./routes/authRoutes');
const homeRoutes = require('./routes/homeRoutes');

const app = express();

// Middlewares globaux 
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Servir les fichiers statiques (CSS, JS front, images)
app.use(express.static(path.join(__dirname, 'public')));

// Logger chaque requête HTTP (sauf /home/logs et fichiers statiques)
app.use((req, res, next) => {
  if (req.url === '/home/logs' || req.url === '/favicon.ico') return next();
  logger.info(`${req.method} ${req.url}`);
  next();
});

// Routes principales 
app.use('/auth', authRoutes);
app.use('/', homeRoutes);

//  Gestion des erreurs 404 
app.use((req, res) => {
  res.status(404).json({ success: false, message: 'Route introuvable' });
});

// Gestion des erreurs globales
app.use((err, req, res, next) => {
  logger.error(`Erreur non gérée : ${err.message}`);
  res.status(500).json({ success: false, message: 'Erreur interne du serveur' });
});

//  Démarrage (avec initialisation de la base) 
const startServer = async () => {
  try {
    // Créer les tables si elles n'existent pas
    await initDB();

    app.listen(config.server.port, () => {
      logger.info(`Serveur demarre sur http://localhost:${config.server.port}`);
    });
  } catch (err) {
    logger.error(` Impossible de démarrer le serveur : ${err.message}`);
    process.exit(1);
  }
};

startServer();

module.exports = app;