const { createLogger, format, transports } = require('winston');
const path = require('path');

const { combine, timestamp, printf, colorize, errors } = format;

// Format pour la console (colorisé + lisible)
const consoleFormat = printf(({ level, message, timestamp, stack }) => {
  return `${timestamp} [${level}] ${stack || message}`;
});

// Format pour le fichier (JSON structuré)
const fileFormat = combine(
  timestamp(),
  errors({ stack: true }),
  format.json()
);

const logger = createLogger({
  level: process.env.NODE_ENV === 'production' ? 'warn' : 'info',

  transports: [
    //  Console 
    new transports.Console({
      format: combine(
        colorize({ all: true }),
        timestamp({ format: 'HH:mm:ss' }),
        errors({ stack: true }),
        consoleFormat
      ),
    }),

    //  Fichier app.log 
    new transports.File({
      filename: path.join(__dirname, '../logs/app.log'),
      format:   fileFormat,
      maxsize:  5 * 1024 * 1024, // 5 MB max
      maxFiles: 3,               // Garder 3 fichiers de rotation
    }),

    // Fichier error.log (erreurs uniquement)
    new transports.File({
      filename: path.join(__dirname, '../logs/error.log'),
      level:    'error',
      format:   fileFormat,
    }),
  ],
});

module.exports = logger;