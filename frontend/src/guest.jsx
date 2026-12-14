import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ArrowUpRight, Bookmark, BriefcaseBusiness, Check, MapPin, Search, X } from 'lucide-react'
import './guest.css'

const sessionKey = 'jobbridge-guest'
async function request(path, options = {}) {
  const token = sessionStorage.getItem(sessionKey)
  const response = await fetch('/api/' + path, {
    ...options, headers: {
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    }
  })
  if (response.status === 401) sessionStorage.removeItem(sessionKey)
  if (!response.ok) throw new Error('Could not complete your request. Please try again.')
  return (await response.json()).data
}

const money = value => new Intl.NumberFormat('en-IN').format(value)
const salary = job => 'NPR ' + money(job.salary.min) + ' – ' + money(job.salary.max)
const positions = ['All roles', 'Remote', 'Hybrid', 'Internship']
export default function Board() {
  const [jobs, setJobs] = useState([])
  const [saved, setSaved] = useState({})
  const [favorites, setFavorites] = useState(false)
  const [filter, setFilter] = useState(positions[0])
  const [query, setQuery] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [waking, setWaking] = useState(false)
  const [detail, setDetail] = useState(null)
  const dialog = useRef(null)
  useEffect(() => {
    const controller = new AbortController()
    const signal = controller.signal
    async function load() {
      const data = await request('jobs', { signal })
      setJobs(data.jobs.sort((a,b) => a.salary.min - b.salary.min))
      if (sessionStorage.getItem(sessionKey)) {
        try {
          const list = await request('saved-jobs', {signal})
          setSaved(Object.fromEntries(list.savedJobs.filter(i => i.job).map(i => [i.job._id, i._id])))
        } catch (err) { if (sessionStorage.getItem(sessionKey)) throw err }
      }
    }
    const notice = setTimeout(() => setWaking(true), 2500)
    const timeout = setTimeout(() => controller.abort(), 75000)
    function clearTimers() {
      clearTimeout(notice)
      clearTimeout(timeout)
    }
    load().catch(() => setError('The job board hasn’t loaded. Please try again in a moment.'))
      .finally(() => { clearTimers(); setLoading(false) })
    return () => { clearTimers(); controller.abort() }
  }, [])
  useEffect(() => {
    if (detail) dialog.current.showModal()
  }, [detail])
  async function toggle(job) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      if (!sessionStorage.getItem(sessionKey)) {
        const { token } = await request('auth/guest', {method:'POST'})
        sessionStorage.setItem(sessionKey, token)
      }
      const next = { ...saved }
      if (saved[job._id]) {
        await request('saved-jobs/' + saved[job._id], {method:'DELETE'})
        delete next[job._id]
      } else {
        const data = await request('saved-jobs', {method:'POST', body:JSON.stringify({ jobId:job._id })})
        next[job._id] = data.savedJob._id
      }
      setSaved(next)
    } catch (err) {
      if (!sessionStorage.getItem(sessionKey)) {
        setSaved({})
        setError('Your guest session ended. Save a role to start again.')
      } else setError(err.message)
    } finally { setBusy(false) }
  }
  function view(onlySaved) {
    setFavorites(onlySaved)
    setQuery('')
    setFilter(positions[0])
  }
  const visible = jobs.filter(job =>
    (!favorites || saved[job._id]) &&
    (filter === positions[0] || [job.workMode,job.jobType].includes(filter.toLowerCase())) &&
    [job.title,job.companyName,job.location,...job.skills].join(' ').toLowerCase().includes(query.trim().toLowerCase())
  )
  function saveButton(job, label = false) {
    const text = saved[job._id] ? 'Remove from saved' : 'Save role'
    return <button className="save" aria-pressed={!!saved[job._id]} aria-label={text+' · '+job.title}
      onClick={()=>toggle(job)} disabled={busy || loading}><Bookmark size={19} fill={saved[job._id]?'currentColor':'none'} />{label && text}</button>
  }
  return <>
    <header><nav className="wrap">
      <button className="logo" onClick={()=>view(false)}><BriefcaseBusiness />JobBridge</button>
      <button className="saved" aria-pressed={favorites} onClick={()=>view(!favorites)}><Bookmark size={17}/>Saved <b>{Object.keys(saved).length}</b></button>
    </nav></header>
    <main className="wrap">
      <section className="hero">
        <div className="kicker"><span/> Guest workspace</div>
        <h1>Find your next <em>role.</em></h1>
        <p>Explore sample openings across Nepal. Save your favorites in this tab.</p>
        <label className="search"><Search/><input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search roles, skills or locations" aria-label="Search roles, skills or locations"/></label>
      </section>
      <div className="toolbar"><h2>{favorites?'Saved roles':'Open roles'} <span>{!loading && visible.length}</span></h2>
        <div className="filters">{positions.map(p=><button key={p} aria-pressed={filter===p} onClick={()=>setFilter(p)}>{filter===p && <Check size={14}/>}{p}</button>)}</div>
      </div>
      {error && <p role="alert">{error} <button onClick={()=>location.reload()}>Retry</button></p>}
      {loading ? <div className="empty startup" role="status" aria-atomic="true">
        <strong>Opening the job board…</strong>
        {waking && <span>The free demo server may be waking up. Listings will appear here automatically, usually within a minute.</span>}
      </div> :
      <div className="grid">
        {visible.map((job, i)=><article key={job._id} style={{animationDelay:i*45+'ms'}}>
          <div className="line"><span className={'mark '+job.category}>{job.companyName.split(' ').map(x=>x[0]).join('')}</span>
            <div><strong>{job.companyName}</strong><small><MapPin size={13}/>{job.location}</small></div>
            {saveButton(job)}
          </div>
          <h3><button onClick={()=>setDetail(job)}>{job.title}</button></h3>
          <div className="tags">{[job.workMode,job.jobType,...job.skills].map(tag=><span key={tag}>{tag}</span>)}</div>
          <div className="line bottom"><div>{salary(job)}<small>Per month</small></div>
            <button className="arrow" aria-label={'View '+job.title} onClick={()=>setDetail(job)}><ArrowUpRight size={19}/></button></div>
        </article>)}
        {!visible.length && !error && <div className="empty"><p>{favorites && !Object.keys(saved).length?'Bookmark a role to see it here.':'No openings match these filters.'}</p><button onClick={()=>view(false)}>Show all roles</button></div>}
      </div>}
      <footer>Fictional listings · Guest saves are temporary · Applications and uploads are disabled.</footer>
    </main>
    <dialog ref={dialog} aria-labelledby="role-title" onClose={()=>setDetail(null)}>
      {detail && <>
        <button aria-label="Close details" className="close" onClick={()=>dialog.current.close()}><X/></button>
        <div className="kicker">{detail.companyName}</div><h2 id="role-title">{detail.title}</h2>
        <p>{detail.location} · {detail.jobType} · {detail.workMode}</p><p>{detail.description}</p>
        <strong>{salary(detail)} per month</strong>
        <div className="tags">{detail.skills.map(skill=><span key={skill}>{skill}</span>)}</div>
        {saveButton(detail,true)}
        {error && <p role="alert">{error}</p>}
      </>}
    </dialog>
  </>
}

createRoot(document.getElementById('root')).render(<Board />)
