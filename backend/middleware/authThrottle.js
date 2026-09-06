const AuthThrottle = require('../models/AuthThrottle');
const { hashToken } = require('../utils/credentials');

// Atomic Mongo counters share limits across processes; TTL is cleanup, not expiry enforcement.
function authThrottle({ limit = 20, windowMs = 15 * 60 * 1000, scope = 'auth', cooldown = false } = {}) {
  return async (req, res, next) => {
    const bucket = Math.floor(Date.now() / windowMs);
    const expiresAt = new Date((bucket + 1) * windowMs);
    const keys = [`ip:${req.ip}`];
    if (typeof req.body?.email === 'string') keys.push(`email:${req.body.email.trim().toLowerCase().slice(0, 254)}`);
    try {
      for (const key of keys) {
        if (cooldown) {
          try {
            await AuthThrottle.findOneAndUpdate(
              { _id: `${scope}:${hashToken(key)}`, expiresAt: { $lte: new Date() } },
              { $set: { count: 1, expiresAt: new Date(Date.now() + windowMs) } },
              { upsert: true, new: true },
            );
          } catch (error) {
            if (error.code !== 11000) throw error;
            res.set('Retry-After', String(Math.ceil(windowMs / 1000)));
            return res.status(429).json({ success: false, message: 'Please wait a minute before requesting another email.' });
          }
          continue;
        }
        const counter = await AuthThrottle.findOneAndUpdate(
          { _id: `${scope}:${bucket}:${hashToken(key)}` },
          { $inc: { count: 1 }, $setOnInsert: { expiresAt } },
          { upsert: true, new: true },
        );
        if (counter.count > limit) {
          res.set('Retry-After', String(Math.max(1, Math.ceil((expiresAt - Date.now()) / 1000))));
          return res.status(429).json({ success: false, message: 'Too many attempts. Please try again later.' });
        }
      }
      next();
    } catch {
      return res.status(503).json({ success: false, message: 'Authentication is temporarily unavailable.' });
    }
  };
}
module.exports = { authThrottle };
