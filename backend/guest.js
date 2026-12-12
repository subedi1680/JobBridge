const User = require('./models/User')
const { generateToken } = require('./utils/credentials')

// Permit only public listings and the synthetic candidate's saved-job flow.
module.exports = function guest(app) {
  if (process.env.MONGODB_URI !== 'mongodb://127.0.0.1:27019/jobbridge_demo_guest') {
    throw new Error('Guest mode requires the temporary local database')
  }
  app.post('/api/auth/guest', async (_req, res) => {
    try {
      const user = await User.findOne({ email: 'candidate@example.com', userType: 'jobseeker' })
      if (!user) return res.sendStatus(503)
      res.json({ success: true, data: { user: user.toProfileJSON(), token: generateToken(user) } })
    } catch { res.sendStatus(503) }
  })
  app.post('/api/auth/logout', (_req, res) => res.json({ success: true }))
  app.use((req, res, next) => {
    if (req.method === 'GET' && /^\/api\/(health|jobs|saved-jobs|notifications|users|applications|auth\/me|profile-views)(\/|$)/.test(req.path)) return next()
    if (req.method === 'POST' && req.path === '/api/auth/refresh') return next()
    if (req.method === 'POST' && req.path === '/api/saved-jobs') {
      req.body = { jobId: req.body.jobId }
      return next()
    }
    if (req.method === 'DELETE' && /^\/api\/saved-jobs\/[0-9a-f]{24}$/.test(req.path)) return next()
    res.status(403).json({ success: false, message: 'Guest access supports browsing and saving jobs only.' })
  })
}
