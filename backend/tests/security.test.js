const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { auth, optionalAuth } = require('../middleware/auth');

const identity = { firstName: 'Test', lastName: 'Person', email: 'test@example.invalid', password: 'synthetic-secret', userType: 'jobseeker' };
const response = () => ({ status: jest.fn().mockReturnThis(), json: jest.fn() });

afterEach(() => jest.restoreAllMocks());

test('profile responses exclude credentials and internal security state even on loaded documents', () => {
  const user = new User({ ...identity, sessionVersion: 3, loginAttempts: 2 });
  const profile = user.toProfileJSON();
  expect(profile.email).toBe(identity.email);
  for (const key of ['password', 'sessionVersion', 'loginAttempts', 'lockUntil', '__v']) {
    expect(profile).not.toHaveProperty(key);
  }
  expect(JSON.parse(JSON.stringify(user))).not.toHaveProperty('password');
});

test('real authentication rejects a cryptographically valid token after session revocation', async () => {
  process.env.JWT_SECRET = 'synthetic-test-secret-with-at-least-32-characters';
  const user = new User({ ...identity, sessionVersion: 2 });
  jest.spyOn(User, 'findById').mockReturnValue({ select: async () => user });
  const token = jwt.sign({ userId: String(user._id), sessionVersion: 1, sessionStartedAt: Date.now() }, process.env.JWT_SECRET, { expiresIn: '15m', issuer: 'jobbridge', audience: 'jobbridge-web' });
  const req = { header: () => `Bearer ${token}` };
  const res = response();
  const next = jest.fn();
  await auth(req, res, next);
  expect(res.status).toHaveBeenCalledWith(401);
  expect(next).not.toHaveBeenCalled();
  await optionalAuth(req, response(), next);
  expect(req.user).toBeUndefined();
});
