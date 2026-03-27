const { Op } = require('sequelize');
const sequelize = require('./index');
const User = require('./User');
const OtpCode = require('./OtpCode');
const logger = require('../services/logService');

// Synchroniser les tables (cree les tables si elles n'existent pas)
const initDB = async () => {
  try {
    await sequelize.sync();
    logger.info('Tables MySQL verifiees / creees');
  } catch (err) {
    logger.error('Erreur init DB : ' + err.message);
    throw err;
  }
};

// Trouver un user par son username
const findByUsername = async (username) => {
  const user = await User.findOne({ where: { username } });
  return user ? user.get({ plain: true }) : null;
};

// Trouver un user par son email
const findByEmail = async (email) => {
  const user = await User.findOne({ where: { email } });
  return user ? user.get({ plain: true }) : null;
};

// Trouver un user par son ID
const findById = async (id) => {
  const user = await User.findByPk(id);
  return user ? user.get({ plain: true }) : null;
};

// Creer un nouvel utilisateur
const createUser = async ({ username, email, phone, password_hash, schema_hash }) => {
  const user = await User.create({ username, email, phone, password_hash, schema_hash });
  return user.id;
};

// Sauvegarder un code OTP en base
const saveOtp = async (userId, code, expiresAt) => {
  // Invalider les anciens OTPs du meme user
  await OtpCode.update(
    { used: 1 },
    { where: { user_id: userId, used: 0 } }
  );

  await OtpCode.create({
    user_id: userId,
    code,
    expires_at: expiresAt,
  });
};

// Recuperer le dernier OTP valide d'un user
const getValidOtp = async (userId) => {
  const otp = await OtpCode.findOne({
    where: {
      user_id: userId,
      used: 0,
      expires_at: { [Op.gt]: new Date() },
    },
    order: [['created_at', 'DESC']],
  });
  return otp ? otp.get({ plain: true }) : null;
};

// Marquer un OTP comme utilise
const markOtpUsed = async (otpId) => {
  await OtpCode.update({ used: 1 }, { where: { id: otpId } });
};

module.exports = {
  initDB,
  findByUsername,
  findByEmail,
  findById,
  createUser,
  saveOtp,
  getValidOtp,
  markOtpUsed,
};
