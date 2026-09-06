const express = require('express');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const { body, validationResult } = require('express-validator');
const User = require('../models/User');
const EmailVerification = require('../models/EmailVerification');
const PasswordReset = require('../models/PasswordReset');
const { auth } = require('../middleware/auth');
const { authThrottle } = require('../middleware/authThrottle');
const { passwordIsValid, passwordMessage, hashToken, hashPIN, generateToken } = require('../utils/credentials');
const { generatePIN, sendVerificationEmail, generateResetToken, sendPasswordResetEmail, sendPasswordResetConfirmation } = require('../utils/emailService');
const router = express.Router();
const emailRule = () => body('email').isString().bail().isLength({ max: 254 }).isEmail().normalizeEmail();
const passwordRule = () => body('password').custom(passwordIsValid).withMessage(passwordMessage);
const confirmRule = () => body('confirmPassword').custom((value, { req }) => value === req.body.password).withMessage('Passwords do not match');
const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ success: false, message: 'Validation failed', errors: errors.array().map(({ path, msg }) => ({ path, msg })) });
  next();
};
const fail = (res, error) => {
  console.error('Authentication request failed:', error.name);
  return res.status(error.code === 11000 ? 409 : 500).json({ success: false, message: error.code === 11000 ? 'Account already exists. Please sign in.' : 'Unable to complete this request. Please try again.' });
};
const emailBudget = authThrottle({ scope: 'auth-email', limit: 5, windowMs: 60 * 60 * 1000 });
const cooldown = authThrottle({ scope: 'auth-email-cooldown', limit: 1, windowMs: 60 * 1000, cooldown: true });
router.use(authThrottle({ scope: 'auth-total', limit: 100 }));
router.use((_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });

router.post('/signup', [emailRule(), passwordRule(), confirmRule(),
  body('firstName').isString().bail().trim().isLength({ min: 2, max: 50 }),
  body('lastName').isString().bail().trim().isLength({ min: 2, max: 50 }),
  body('userType').isIn(['jobseeker', 'employer']),
  body('agreeToTerms').equals('true'), validate, emailBudget, cooldown], async (req, res) => {
  try {
    const { email, firstName, lastName, password, userType } = req.body;
    if (await User.exists({ email })) return res.status(409).json({ success: false, message: 'Account already exists. Please sign in.' });
    const pin = generatePIN();
    const passwordHash = await bcrypt.hash(password, 12);
    await EmailVerification.deleteMany({ email });
    await EmailVerification.create({ email, pinHash: hashPIN(pin), userData: { firstName, lastName, passwordHash, userType } });
    const sent = await sendVerificationEmail(email, pin, firstName);
    if (!sent.success) return res.status(503).json({ success: false, message: 'Email could not be sent. Please try again in a minute.' });
    return res.json({ success: true, message: 'Verification PIN sent to your email.', data: { email, expiresIn: '15 minutes' } });
  } catch (error) { return fail(res, error); }
});

router.post('/verify-email', [emailRule(), body('pin').isString().bail().matches(/^\d{6}$/), validate,
  authThrottle({ scope: 'verify', limit: 5 })], async (req, res) => {
  try {
    const { email, pin } = req.body;
    // Increment on every attempt atomically, so concurrent guesses cannot reset the budget.
    const pending = await EmailVerification.findOneAndUpdate(
      { email, verified: false, attempts: { $lt: 5 }, expiresAt: { $gt: new Date() }, pinHash: { $exists: true } },
      { $inc: { attempts: 1 } }, { new: true });
    if (!pending || pending.pinHash !== hashPIN(pin)) return res.status(400).json({ success: false, message: 'Invalid or expired verification. Please check the PIN or register again.' });
    let user;
    await mongoose.connection.transaction(async (session) => {
      const claimed = await EmailVerification.findOneAndDelete({ _id: pending._id, pinHash: hashPIN(pin), verified: false, expiresAt: { $gt: new Date() } }, { session });
      if (!claimed) throw new Error('Verification already used');
      user = User.fromVerifiedRegistration(email, claimed.userData);
      await user.save({ session });
    });
    return res.status(201).json({ success: true, message: 'Email verified successfully!', data: { user: user.toProfileJSON(), token: generateToken(user) } });
  } catch (error) { return fail(res, error); }
});

router.post('/resend-pin', [emailRule(), validate, emailBudget, cooldown], async (req, res) => {
  try {
    const pin = generatePIN();
    const pending = await EmailVerification.findOneAndUpdate(
      { email: req.body.email, verified: false, attempts: { $lt: 5 }, expiresAt: { $gt: new Date() }, 'userData.passwordHash': { $exists: true } },
      { $set: { pinHash: hashPIN(pin) } }, { new: true });
    // Resending never extends expiry or resets the attempt count.
    if (pending) await sendVerificationEmail(pending.email, pin, pending.userData.firstName);
    return res.json({ success: true, message: 'If a pending registration exists, a new PIN has been sent. Otherwise register again.' });
  } catch (error) { return fail(res, error); }
});

router.post('/login', [emailRule(), body('password').isString().bail().isLength({ min: 1, max: 1024 }), validate,
  authThrottle({ scope: 'login', limit: 15 })], async (req, res) => {
  try {
    const user = await User.findByEmail(req.body.email);
    if (!user || !user.isActive || user.isLocked || !(await user.comparePassword(req.body.password))) {
      if (user && !user.isLocked) await user.incLoginAttempts();
      return res.status(401).json({ success: false, message: 'Unable to sign in. Check your credentials or try again later.' });
    }
    await user.resetLoginAttempts();
    await user.updateLastLogin();
    return res.json({ success: true, message: 'Login successful', data: { user: user.toProfileJSON(), token: generateToken(user) } });
  } catch (error) { return fail(res, error); }
});
router.get('/me', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    return res.json({ success: true, data: { user: user.toProfileJSON() } });
  } catch (error) { return fail(res, error); }
});
router.post('/logout', auth, async (req, res) => {
  try {
    await User.updateOne({ _id: req.user.id }, { $inc: { sessionVersion: 1 } });
    return res.json({ success: true, message: 'Signed out of all sessions.' });
  } catch (error) { return fail(res, error); }
});
router.post('/refresh', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    return res.json({ success: true, data: { token: generateToken(user, req.user.sessionStartedAt) } });
  } catch (error) { return fail(res, error); }
});
router.post('/forgot-password', [emailRule(), validate, emailBudget, cooldown], async (req, res) => {
  try {
    const user = await User.findOne({ email: req.body.email, isActive: true });
    if (user) {
      const token = generateResetToken();
      await PasswordReset.deleteMany({ userId: user._id });
      await PasswordReset.create({ email: user.email, userId: user._id, token: hashToken(token) });
      await sendPasswordResetEmail(user.email, token, user.firstName);
    }
    return res.json({ success: true, message: 'If an account exists with this email, you will receive a password reset link shortly.' });
  } catch (error) { return fail(res, error); }
});
router.post('/reset-password', [body('token').isString().bail().matches(/^[a-f0-9]{64}$/), passwordRule(), confirmRule(), validate,
  authThrottle({ scope: 'reset', limit: 10 })], async (req, res) => {
  try {
    let user;
    await mongoose.connection.transaction(async (session) => {
      const reset = await PasswordReset.findOneAndDelete({ token: hashToken(req.body.token), used: false, expiresAt: { $gt: new Date() } }, { session });
      if (!reset) { const error = new Error('Invalid token'); error.invalidToken = true; throw error; }
      user = await User.findOne({ _id: reset.userId, isActive: true }).select('+password').session(session);
      if (!user) throw new Error('Account unavailable');
      user.password = req.body.password;
      user.loginAttempts = 0;
      user.lockUntil = null;
      await user.save({ session }); // Password hook revokes all existing sessions.
      await PasswordReset.deleteMany({ userId: user._id }, { session });
    });
    await sendPasswordResetConfirmation(user.email, user.firstName);
    return res.json({ success: true, message: 'Password reset successful. Please sign in again.' });
  } catch (error) {
    if (error.invalidToken) return res.status(400).json({ success: false, message: 'Invalid or expired reset token.' });
    return fail(res, error);
  }
});
router.get('/verify-reset-token/:token', async (req, res) => {
  try {
    if (!/^[a-f0-9]{64}$/.test(req.params.token)) return res.status(400).json({ success: false, message: 'Invalid or expired reset token.' });
    const reset = await PasswordReset.exists({ token: hashToken(req.params.token), used: false, expiresAt: { $gt: new Date() } });
    return res.status(reset ? 200 : 400).json({ success: Boolean(reset), message: reset ? 'Token is valid' : 'Invalid or expired reset token.' });
  } catch (error) { return fail(res, error); }
});
module.exports = router;
