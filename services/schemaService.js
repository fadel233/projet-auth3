const bcrypt = require('bcrypt');
const config = require('../config/config');
const logger = require('./logService');

/**
 * Transformer la séquence de points en chaîne normalisée
 * Ex: [0, 4, 8, 5, 2] → "0-4-8-5-2"
 * @param {number[]} sequence - tableau des indices de points (0 à 8)
 * @returns {string}
 */
const normalizeSequence = (sequence) => {
  if (!Array.isArray(sequence) || sequence.length < 4) {
    throw new Error('Le schéma doit contenir au moins 4 points');
  }
  return sequence.join('-');
};

/**
 * Hasher un schéma (lors de l'inscription)
 * @param {number[]} sequence
 * @returns {string} hash bcrypt
 */
const hashSchema = async (sequence) => {
  const normalized = normalizeSequence(sequence);
  return bcrypt.hash(normalized, config.bcrypt.saltRounds);
};

/**
 * Vérifier un schéma soumis contre le hash en base
 * @param {number[]} submittedSequence
 * @param {string}   storedHash
 * @returns {boolean}
 */
const verifySchema = async (submittedSequence, storedHash) => {
  try {
    const normalized = normalizeSequence(submittedSequence);
    const isMatch    = await bcrypt.compare(normalized, storedHash);

    if (isMatch) {
      logger.info(' Étape 3 (schéma) validée');
    } else {
      logger.warn('Schéma incorrect');
    }

    return isMatch;
  } catch (err) {
    logger.warn(`Erreur validation schéma : ${err.message}`);
    return false;
  }
};

module.exports = { hashSchema, verifySchema, normalizeSequence };