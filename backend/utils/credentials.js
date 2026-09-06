const crypto = require('node:crypto');
const jwt = require('jsonwebtoken');

const passwordIsValid = (password) => typeof password === 'string' &&
  password.length >= 12 && Buffer.byteLength(password, 'utf8') <= 72;
const passwordMessage = 'Use at least 12 characters and no more than 72 UTF-8 bytes.';
const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');
// PINs have low entropy, so use a keyed digest rather than a fast unkeyed hash.
const hashPIN = (pin) => crypto.createHmac('sha256', process.env.JWT_SECRET).update(pin).digest('hex');
const jwtOptions = { algorithms: ['HS256'], issuer: 'jobbridge', audience: 'jobbridge-web' };
const MAX_SESSION_AGE = 8 * 60 * 60 * 1000;
function generateToken(user, sessionStartedAt = Date.now()) {
  return jwt.sign({ userId: String(user._id), sessionVersion: user.sessionVersion || 0, sessionStartedAt }, process.env.JWT_SECRET, {
    expiresIn: '15m', algorithm: 'HS256', issuer: jwtOptions.issuer, audience: jwtOptions.audience,
  });
}
function sessionIsValid(decoded, user) {
  return Number.isInteger(decoded.sessionVersion) && decoded.sessionVersion === (user.sessionVersion || 0) &&
    Number.isFinite(decoded.sessionStartedAt) && decoded.sessionStartedAt <= Date.now() &&
    Date.now() - decoded.sessionStartedAt < MAX_SESSION_AGE;
}
module.exports = { passwordIsValid, passwordMessage, hashToken, hashPIN, generateToken, jwtOptions, sessionIsValid };
