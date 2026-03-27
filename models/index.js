const { Sequelize } = require('sequelize');
const config = require('../config/config');
const logger = require('../services/logService');

// Connexion Sequelize a MySQL
const sequelize = new Sequelize(
  config.db.database,
  config.db.user,
  config.db.password,
  {
    host: config.db.host,
    port: config.db.port,
    dialect: 'mysql',
    logging: false,
  }
);

// Test de connexion
sequelize.authenticate()
  .then(() => logger.info('Connexion MySQL etablie'))
  .catch((err) => {
    logger.error('Impossible de se connecter a MySQL : ' + err.message);
    process.exit(1);
  });

module.exports = sequelize;
