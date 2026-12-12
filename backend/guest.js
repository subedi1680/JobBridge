const { randomUUID } = require('node:crypto')
const User = require('./models/User')
const SavedJob = require('./models/SavedJob')
const { generateToken } = require('./utils/credentials')
const { auth } = require('./middleware/auth')

module.exports = function guest(app) {
  const expected = `mongodb://127.0.0.1:${process.env.GUEST_DB_PORT || '27019'}/jobbridge_demo_guest`
  if (process.env.MONGODB_URI !== expected) throw new Error('Guest mode requires the temporary database')
  let setup
  let remaining = 60
  setInterval(() => { remaining = 60 }, 60000).unref()

  async function prepare() {
    // Only the disposable demo collections use automatic expiry.
    await User.collection.createIndex({ guestUntil: 1 }, { expireAfterSeconds: 0 })
    await SavedJob.collection.createIndex({ createdAt: 1 }, { expireAfterSeconds: 28800 })
    const template = await User.findByEmail('candidate@example.com')
    if (!template) throw new Error('Guest profile unavailable')
    return template.password
  }
  app.post('/api/auth/guest', async (_req, res) => {
    if (remaining <= 0) return res.status(429).set('Retry-After', '60').json({ success:false })
    remaining--
    try {
      setup ||= prepare()
      const passwordHash = await setup
      const user = User.fromVerifiedRegistration(`guest-${randomUUID()}@example.com`, {
        firstName: 'Guest', lastName: 'Candidate', userType: 'jobseeker', passwordHash
      })
      user.set('guestUntil', new Date(Date.now() + 28800000), { strict: false })
      await user.save()
      res.json({ success:true, data:{ user:user.toProfileJSON(), token:generateToken(user) } })
    } catch {
      setup = undefined
      res.status(503).json({ success:false, message:'Guest sessions are starting. Please retry.' })
    }
  })
  app.post('/api/auth/logout', auth, async (req, res) => {
    try {
      await User.deleteOne({ _id:req.user.id, userType:'jobseeker' })
      await SavedJob.deleteMany({ user:req.user.id })
      res.json({ success:true })
    } catch { res.sendStatus(503) }
  })
  app.use((req, res, next) => {
    if (req.method === 'GET' && /^\/api\/(health|jobs|jobs\/[0-9a-f]{24}|saved-jobs|auth\/me)$/.test(req.path)) {
      if (Object.keys(req.query).length) return res.sendStatus(400)
      return next()
    }
    if (req.method === 'POST' && req.path === '/api/auth/refresh') return next()
    if (req.method === 'POST' && req.path === '/api/saved-jobs') {
      if (typeof req.body?.jobId !== 'string' || !/^[0-9a-f]{24}$/.test(req.body.jobId)) return res.sendStatus(400)
      req.body = { jobId:req.body.jobId }
      return next()
    }
    if (req.method === 'DELETE' && /^\/api\/saved-jobs\/[0-9a-f]{24}$/.test(req.path)) return next()
    res.status(403).json({ success:false, message:'Guest access supports browsing and saving jobs only.' })
  })
}
