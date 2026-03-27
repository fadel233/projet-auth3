const path = require('path');
const fs = require('fs');
const logger = require('../services/logService');

// GET /home 
const showHome = (req, res) => {
  res.sendFile(path.join(__dirname, '../views/home.html'));
};

// GET /home/info
// Retourne les infos de l'utilisateur connecté 
const getUserInfo = (req, res) => {
  const { userId, email, username } = req.user;
  logger.info(`Info utilisateur demandée — email: ${email}`);

  return res.status(200).json({
    success: true,
    user: { id: userId, email, username },
  });
};

// POST /home/operation 
// Exemple d'opération protégée 
const doOperation = (req, res) => {
  const { type } = req.body;
  const { username } = req.user;

  logger.info(`Opération "${type}" effectuée par : ${username}`);

  return res.status(200).json({
    success: true,
    message: `Opération "${type}" exécutée avec succès.`,
    executedBy: username,
    timestamp: new Date().toISOString(),
  });
};

//POST /auth/logout 
const logout = (req, res) => {
  const { username } = req.user;
  logger.info(`Déconnexion — user: ${username}`);

  // Côté client, le token JWT sera supprimé du localStorage
  return res.status(200).json({
    success: true,
    message: 'Déconnexion réussie.',
    redirectTo: '/auth/login',
  });
};

// GET /home/logs-page
const showLogs = (req, res) => {
  res.sendFile(path.join(__dirname, '../views/logs.html'));
};

// GET /home/logs
const getLogs = (req, res) => {
  const logPath = path.join(__dirname, '../logs/app.log');

  try {
    const content = fs.readFileSync(logPath, 'utf-8');
    const lines = content.trim().split('\n').filter(Boolean);
    const last30 = lines.slice(-30);

    const logs = last30.map(line => {
      try {
        return JSON.parse(line);
      } catch {
        return null;
      }
    }).filter(Boolean);

    return res.status(200).json({ success: true, logs });
  } catch (err) {
    return res.status(200).json({ success: true, logs: [] });
  }
};

module.exports = { showHome, getUserInfo, doOperation, logout, showLogs, getLogs };