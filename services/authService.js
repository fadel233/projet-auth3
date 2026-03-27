const bcrypt = require('bcrypt');
const config = require('../config/config');
const User = require('../models/userModel');
const logger = require('./logService');

/**
 * Vérifier username + mot de passe
 * @returns {Object|null} user si ok, null sinon
 */
const verifyCredentials = async (email, password) => {
  const user = await User.findByEmail(email);

  if (!user) {
    logger.warn(`Tentative login échouée — email inconnu : ${email}`);
    return null;
  }

  const isMatch = await bcrypt.compare(password, user.password_hash);

  if (!isMatch) {
    logger.warn(`Tentative login échouée — mauvais mot de passe pour : ${email}`);
    return null;
  }

  logger.info(`Étape 1 (login) validée pour : ${email}`);
  return user;
};

/**
 * Hasher un mot de passe
 */
const hashPassword = async (plainPassword) => {
  return bcrypt.hash(plainPassword, config.bcrypt.saltRounds);
};

/**
 * Créer un nouvel utilisateur en base
 */
const registerUser = async ({ username, email, phone, password, schemaHash }) => {
  const password_hash = await hashPassword(password);

  const userId = await User.createUser({
    username,
    email,
    phone,
    password_hash,
    schema_hash: schemaHash,
  });

  logger.info(`Nouvel utilisateur créé — ID: ${userId}, username: ${username}`);
  return userId;
};

module.exports = { verifyCredentials, hashPassword, registerUser };