function validateEnvironment(env = process.env) {
  if (!env.MONGODB_URI || !/^mongodb(?:\+srv)?:\/\//.test(env.MONGODB_URI)) throw new Error('Set MONGODB_URI to a MongoDB replica-set connection string.');
  if (!env.JWT_SECRET || Buffer.byteLength(env.JWT_SECRET) < 32) throw new Error('JWT_SECRET must contain at least 32 bytes.');
  if (!/^[a-fA-F0-9]{64}$/.test(env.MESSAGE_ENCRYPTION_KEY || '')) throw new Error('MESSAGE_ENCRYPTION_KEY must be a persistent 32-byte hexadecimal key.');
  const frontend = new URL(env.FRONTEND_URL || 'http://localhost:5173');
  if (!['http:', 'https:'].includes(frontend.protocol) || frontend.username || frontend.password || frontend.pathname !== '/' || frontend.search || frontend.hash) throw new Error('FRONTEND_URL must be a web origin without a path.');
  if (env.NODE_ENV === 'production' && frontend.protocol !== 'https:') throw new Error('Production FRONTEND_URL must use HTTPS.');
  const proxyHops = Number(env.TRUST_PROXY_HOPS || 0);
  const port = Number(env.PORT || 5000);
  if (!Number.isInteger(proxyHops) || proxyHops < 0 || proxyHops > 5) throw new Error('Invalid TRUST_PROXY_HOPS.');
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid PORT.');
  return { frontendOrigin: frontend.origin, proxyHops, port };
}
module.exports = { validateEnvironment };
