const { createLogger, format, transports } = require('winston');
const { combine, timestamp, printf, errors } = format;
const path = require('path');
const fs = require('fs');

// --- START OF CHANGES ---
let logBasePath;
if (process.pkg) {
  logBasePath = path.dirname(process.execPath);
} else {
  logBasePath = __dirname;
}
const logDirectory = path.join(logBasePath, 'logs');
// --- END OF CHANGES ---

if (!fs.existsSync(logDirectory)) {
  try {
    fs.mkdirSync(logDirectory, { recursive: true });
  } catch (err) {
    console.error(`Failed to create log directory ${logDirectory}: ${err.message}`);
  }
}

// Define log format
const logFormat = printf(({ level, message, timestamp, stack, ...meta }) => {
  const splat = meta[Symbol.for('splat')] || [];
  const additional = splat.length > 0 ? splat.join(' ') : '';
  return `${timestamp} [${level.toUpperCase()}]: ${stack || message}${additional ? ` ${additional}` : ''}`;
});

// Filter for info transport to exclude error level
const infoFilter = format((info) => {
  return info.level === 'info' || info.level === 'warn' ? info : false;
});

// Filter for error transport to include only error level
const errorFilter = format((info) => {
  return info.level === 'error' ? info : false;
});

// Create logger instance
const logger = createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: combine(
    timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    errors({ stack: true }),
    logFormat
  ),
  transports: [
    new transports.File({
      filename: path.join(logDirectory, 'info.log'),
      level: 'info',
      maxsize: 10485760, // 10MB (corrected from 5MB as per comment)
      maxFiles: 5,
      tailable: true,
      format: combine(infoFilter()), // Apply info filter
    }),
    new transports.File({
      filename: path.join(logDirectory, 'error.log'),
      level: 'error',
      maxsize: 10485760, // 10MB
      maxFiles: 5,
      tailable: true,
      format: combine(errorFilter()), // Apply error filter
    }),
  ],
});

module.exports = logger;