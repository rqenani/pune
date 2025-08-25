
import React, { useEffect, useMemo, useState } from 'react'
import { Routes, Route, Link, useNavigate, useParams } from 'react-router-dom'
import { initFirebase, adminSignIn } from './firebase'
import {
  getFirestore, collection, addDoc, onSnapshot, query, where, orderBy, serverTimestamp, doc, updateDoc, deleteDoc, Timestamp, getDoc
} from 'firebase/firestore'
import * as XLSX from 'xlsx'
import Papa from 'papaparse'

const KATEGORITE = [
  'Hoteleri-Turizëm','IT & Teknologji','Marketing & Shitje','Ndërtim & Arkitekturë',
  'Shëndetësi & Farmaceutikë','Administratë & Burime Njerëzore','Financë & Bankë',
  'Edukimi & Trajnim','Transport & Logjistikë','Prodhim & Industri','Tjetër'
]
const QARQET = ['Berat','Dibër','Durrës','Elbasan','Fier','Gjirokastër','Korçë','Kukës','Lezhë','Shkodër','Tiranë','Vlorë']

function timeSince(dateish){
  if(!dateish) return 'pak më parë'
  const d = dateish instanceof Date? dateish : new Date(dateish)
  const seconds = Math.floor((new Date() - d) / 1000)
  let interval = seconds / 31536000
  if (interval > 1) return Math.floor(interval) + ' vite më parë'
  interval = seconds / 2592000
  if (interval > 1) return Math.floor(interval) + ' muaj më parë'
  interval = seconds / 86400
  if (interval > 1) return Math.floor(interval) + ' ditë më parë'
  interval = seconds / 3600
  if (interval > 1) return Math.floor(interval) + ' orë më parë'
  interval = seconds / 60
  if (interval > 1) return Math.floor(interval) + ' minuta më parë'
  return 'Sapo postuar'
}

function isActiveRange(st, en){
  const n = new Date()
  const start = st?.toDate ? st.toDate() : (st? new Date(st): null)
  const end   = en?.toDate ? en.toDate() : (en? new Date(en): null)
  if(start && n < start) return false
  if(end && n > end) return false
  return true
}
function matchTargets(ad, ctx){
  const t = ad.targets || {}
  const matchCat = Array.isArray(t.category) && t.category.length>0 ? t.category.includes(ctx.category||'') : true
  const matchQark = Array.isArray(t.qarku) && t.qarku.length>0 ? t.qarku.includes(ctx.qarku||'') : true
  const matchRole = t.role && t.role!=='any' ? t.role === (ctx.role||'any') : true
  return matchCat && matchQark && matchRole
}
function pickAd(ads, placement, ctx){
  const list = ads
    .filter(a => a.status==='approved')
    .filter(a => isActiveRange(a.startAt, a.endAt))
    .filter(a => Array.isArray(a.placements) && a.placements.includes(placement))
    .filter(a => matchTargets(a, ctx))
    .sort((a,b) => (b.priority||0) - (a.priority||0))
  return list[0] || null
}

const MapPinIcon = (props) => (
  <svg {...props} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
    <circle cx="12" cy="10" r="3" />
  </svg>
)
const BriefcaseIcon = (props) => (
  <svg {...props} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect width="20" height="14" x="2" y="7" rx="2" ry="2" />
    <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
  </svg>
)
const DollarSignIcon = (props) => (
  <svg {...props} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="12" x2="12" y1="2" y2="22" />
    <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
  </svg>
)
const PlusCircleIcon = (props) => (
  <svg {...props} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10" />
    <line x1="12" x2="12" y1="8" y2="16" />
    <line x1="8" x2="16" y1="12" y2="12" />
  </svg>
)

export default function App(){
  const [ready, setReady] = useState(false)
  const [db, setDb] = useState(null)

  useEffect(() => { initFirebase().then(({db}) => { setDb(db); setReady(true) }) }, [])
  if(!ready) return <div className="flex justify-center items-center h-screen">Duke u përgatitur…</div>

  return (
    <div className="bg-gray-50 min-h-screen font-sans">
      <Header />
      <main className="container mx-auto p-4 md:p-6">
        <Routes>
          <Route path="/" element={<Home db={db} />} />
          <Route path="/post-job" element={<PostJob db={db} />} />
          <Route path="/post-candidate" element={<PostCandidate db={db} />} />
          <Route path="/job/:id" element={<JobDetail db={db} />} />
          <Route path="/candidate/:id" element={<CandidateDetail db={db} />} />
          <Route path="/admin" element={<AdminGate><AdminPanel db={db} /></AdminGate>} />
          <Route path="/import" element={<PublicImport db={db} />} />
          <Route path="*" element={<div>404</div>} />
        </Routes>
      </main>
      <Footer />
    </div>
  )
}

function Header(){
  return (
    <header className="bg-white shadow-md sticky top-0 z-50">
      <nav className="container mx-auto px-4 md:px-6 py-3 flex justify-between items-center">
        <Link to="/" className="flex items-center space-x-3">
          <img src="/logo.svg" className="h-10 w-auto" />
        </Link>
        <div className="flex items-center gap-2">
          <Link to="/post-job" className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700 flex items-center space-x-2">
            <PlusCircleIcon className="w-5 h-5" /><span>Posto Njoftim</span>
          </Link>
          <Link to="/post-candidate" className="bg-violet-600 text-white px-4 py-2 rounded-md hover:bg-violet-700 flex items-center space-x-2">
            <PlusCircleIcon className="w-5 h-5" /><span>Posto CV</span>
          </Link>
        </div>
      </nav>
    </header>
  )
}

function Home({ db }){
  const [mode, setMode] = useState('jobs')
  const [filters, setFilters] = useState({ keyword:'', location:'', category:'' })
  const [jobs, setJobs] = useState([])
  const [cands, setCands] = useState([])
  const [ads, setAds] = useState([])

  useEffect(() => {
    const qJobs = query(collection(db, 'jobs'), where('status','==','approved'), orderBy('postedAt','desc'))
    const unsubJ = onSnapshot(qJobs, snap => setJobs(snap.docs.map(d => ({ id: d.id, ...d.data() }))))
    const qC = query(collection(db, 'candidates'), where('status','==','approved'), orderBy('postedAt','desc'))
    const unsubC = onSnapshot(qC, snap => setCands(snap.docs.map(d => ({ id: d.id, ...d.data() }))))
    const unsubA = onSnapshot(collection(db, 'ads'), snap => setAds(snap.docs.map(d => ({ id:d.id, ...d.data() }))))
    return () => { unsubJ(); unsubC(); unsubA(); }
  }, [db])

  const handleFilterChange = (e) => {
    const { name, value } = e.target
    setFilters(prev => ({ ...prev, [name]: value }))
  }

  const filteredJobs = useMemo(() => {
    const now = new Date()
    return jobs.filter(job => {
      const ex = job.expiresAt?.toDate ? job.expiresAt.toDate() : (job.expiresAt? new Date(job.expiresAt): null)
      const stillActive = ex ? ex > now : true
      if(!stillActive) return false
      const kw = filters.keyword.trim().toLowerCase()
      const keywordMatch = !kw ? true : (job.title + ' ' + job.companyName).toLowerCase().includes(kw)
      const locationMatch = !filters.location || job.location?.qarku === filters.location
      const categoryMatch = !filters.category || job.category === filters.category
      return keywordMatch && locationMatch && categoryMatch
    })
  }, [jobs, filters])

  const filteredCands = useMemo(() => {
    const now = new Date()
    return cands.filter(c => {
      const ex = c.expiresAt?.toDate ? c.expiresAt.toDate() : (c.expiresAt? new Date(c.expiresAt): null)
      const stillActive = ex ? ex > now : true
      if(!stillActive) return false
      const kw = filters.keyword.trim().toLowerCase()
      const inText = [c.fullName, c.title, (c.skills || []).join(' ')].join(' ').toLowerCase()
      const keywordMatch = !kw ? true : inText.includes(kw)
      const locationMatch = !filters.location || c.location?.qarku === filters.location
      const categoryMatch = !filters.category || c.category === filters.category
      return keywordMatch && locationMatch && categoryMatch
    })
  }, [cands, filters])

  const ctx = { category: filters.category, qarku: filters.location, role: mode==='jobs'?'candidate':'employer' }
  const topAd = pickAd(ads, 'home_top', ctx)
  const footerAd = pickAd(ads, 'home_footer', ctx)
  const inlineAd = pickAd(ads, 'home_inline', ctx)

  return (
    <div>
      {topAd && (
        <a href={topAd.linkUrl || '#'} target="_blank" rel="noreferrer" className="block mb-4">
          <img src={topAd.imageUrl} alt={topAd.title} className="w-full rounded-lg shadow" />
        </a>
      )}

      <div className="bg-indigo-700 text-white rounded-lg p-8 mb-8 text-center">
        <div className="flex justify-center mb-4 gap-2">
          <button className={`px-4 py-2 rounded-md ${mode==='jobs'?'bg-white text-indigo-700 font-semibold':'bg-indigo-600 text-white'}`} onClick={() => setMode('jobs')}>Kërkoj të punësoj (PUNË)</button>
          <button className={`px-4 py-2 rounded-md ${mode==='candidates'?'bg-white text-indigo-700 font-semibold':'bg-indigo-600 text-white'}`} onClick={() => setMode('candidates')}>Kërkoj punë (KANDIDATË)</button>
        </div>
        <h1 className="text-3xl md:text-4xl font-bold mb-2">{mode==='jobs'?'Gjej Kandidatin Ideal':'Gjej Punën të Përshtatshme'}</h1>
        <p className="text-indigo-200 mb-6">{mode==='jobs'?'Filtro njoftimet e punës…':'Filtro kandidatët…'}</p>
        <div className="bg-white p-4 rounded-lg shadow-lg grid grid-cols-1 md:grid-cols-4 gap-4">
          <input type="text" name="keyword" placeholder={mode==='jobs'?'Fjalë kyçe (p.sh. Kamarier)':'Fjalë kyçe (aftësi, emër, rol)'} className="col-span-1 md:col-span-2 p-3 border border-gray-300 rounded-md text-gray-800 focus:ring-2 focus:ring-indigo-500" onChange={handleFilterChange} value={filters.keyword} />
          <select name="location" className="p-3 border border-gray-300 rounded-md text-gray-800 focus:ring-2 focus:ring-indigo-500" onChange={handleFilterChange} value={filters.location}>
            <option value="">Të gjitha Qarqet</option>
            {QARQET.map(q => <option key={q} value={q}>{q}</option>)}
          </select>
          <select name="category" className="p-3 border border-gray-300 rounded-md text-gray-800 focus:ring-2 focus:ring-indigo-500" onChange={handleFilterChange} value={filters.category}>
            <option value="">Të gjitha Kategoritë</option>
            {KATEGORITE.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
      </div>

      {mode==='jobs' ? (
        <>
          <h2 className="text-2xl font-bold text-gray-800 mb-6">Njoftimet e Fundit</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredJobs.map((job, idx) => (
              <React.Fragment key={job.id}>
                <JobCard job={job} />
                {(inlineAd && (idx===2)) && (
                  <a href={inlineAd.linkUrl || '#'} target="_blank" rel="noreferrer" className="block md:col-span-2 lg:col-span-3">
                    <img src={inlineAd.imageUrl} alt={inlineAd.title} className="w-full rounded-lg shadow" />
                  </a>
                )}
              </React.Fragment>
            ))}
            {filteredJobs.length === 0 && <p className="col-span-full text-center text-gray-500">Nuk u gjet asnjë njoftim.</p>}
          </div>
        </>
      ) : (
        <>
          <h2 className="text-2xl font-bold text-gray-800 mb-6">Kandidatët e Fundit</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredCands.map((c, idx) => (
              <React.Fragment key={c.id}>
                <CandidateCard cand={c} />
                {(inlineAd && (idx===2)) && (
                  <a href={inlineAd.linkUrl || '#'} target="_blank" rel="noreferrer" className="block md:col-span-2 lg:col-span-3">
                    <img src={inlineAd.imageUrl} alt={inlineAd.title} className="w-full rounded-lg shadow" />
                  </a>
                )}
              </React.Fragment>
            ))}
            {filteredCands.length === 0 && <p className="col-span-full text-center text-gray-500">Nuk u gjet asnjë kandidat.</p>}
          </div>
        </>
      )}

      {footerAd && (
        <a href={footerAd.linkUrl || '#'} target="_blank" rel="noreferrer" className="block my-6">
          <img src={footerAd.imageUrl} alt={footerAd.title} className="w-full rounded-lg shadow" />
        </a>
      )}
    </div>
  )
}

function JobCard({ job }){
  const nav = useNavigate()
  return (
    <div onClick={() => nav(`/job/${job.id}`)} className="bg-white border border-gray-200 rounded-lg shadow-sm p-6 cursor-pointer hover:shadow-lg hover:border-indigo-500 transition-all duration-300 flex flex-col justify-between">
      <div>
        <div className="flex items-start justify-between mb-4">
          <div>
            <h3 className="text-xl font-bold text-gray-900">{job.title}</h3>
            <p className="text-gray-600">{job.companyName}</p>
          </div>
          <span className="bg-indigo-100 text-indigo-800 text-xs font-semibold px-2.5 py-0.5 rounded-full">{job.contractType}</span>
        </div>
        <div className="space-y-3 text-sm text-gray-700">
          <div className="flex items-center space-x-2"><MapPinIcon className="w-4 h-4 text-gray-400"/><span>{job.location?.qyteti}, {job.location?.qarku}</span></div>
          <div className="flex items-center space-x-2"><BriefcaseIcon className="w-4 h-4 text-gray-400"/><span>{job.category}</span></div>
          <div className="flex items-center space-x-2"><DollarSignIcon className="w-4 h-4 text-gray-400"/><span>{job.salary}</span></div>
        </div>
      </div>
      <div className="mt-6 pt-4 border-t border-gray-100 text-right">
        <p className="text-xs text-gray-500">Postuar: {timeSince(job.postedAt?.toDate ? job.postedAt.toDate() : job.postedAt)}</p>
      </div>
    </div>
  )
}

function CandidateCard({ cand }){
  const nav = useNavigate()
  return (
    <div onClick={() => nav(`/candidate/${cand.id}`)} className="bg-white border border-gray-200 rounded-lg shadow-sm p-6 cursor-pointer hover:shadow-lg hover:border-indigo-500 transition-all duration-300 flex flex-col justify-between">
      <div>
        <div className="flex items-start justify-between mb-2">
          <h3 className="text-xl font-bold text-gray-900">{cand.fullName}</h3>
          <span className="bg-violet-100 text-violet-800 text-xs font-semibold px-2.5 py-0.5 rounded-full">{cand.category}</span>
        </div>
        <p className="text-gray-700 font-medium">{cand.title}</p>
        <div className="space-y-2 text-sm text-gray-700 mt-2">
          <div className="flex items-center space-x-2"><MapPinIcon className="w-4 h-4 text-gray-400"/><span>{cand.location?.qyteti}, {cand.location?.qarku}</span></div>
          <div className="text-gray-600">Eksperiencë: {cand.experienceYears}+ vite</div>
          {Array.isArray(cand.skills)&&cand.skills.length>0 && (<div className="text-gray-600 truncate">Aftësi: {cand.skills.join(', ')}</div>)}
        </div>
      </div>
      <div className="mt-6 pt-4 border-t border-gray-100 text-right">
        <p className="text-xs text-gray-500">Postuar: {timeSince(cand.postedAt?.toDate ? cand.postedAt.toDate() : cand.postedAt)}</p>
      </div>
    </div>
  )
}

function JobDetail({ db }){
  const { id } = useParams()
  const [job, setJob] = useState(null)
  const [ads, setAds] = useState([])
  useEffect(() => {
    const unsub = onSnapshot(doc(getFirestore(), 'jobs', id), d => setJob({ id: d.id, ...d.data() }))
    const unsubA = onSnapshot(collection(getFirestore(), 'ads'), snap => setAds(snap.docs.map(x=>({id:x.id,...x.data()}))))
    return () => {unsub(); unsubA()}
  }, [id])
  if(!job) return <div>Duke ngarkuar…</div>
  const ctx = { category: job.category, qarku: job.location?.qarku, role: 'candidate' }
  const sideAd = pickAd(ads, 'detail_sidebar', ctx)
  return (
    <div className="bg-white p-8 rounded-lg shadow-lg max-w-4xl mx-auto">
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">{job.title}</h1>
          <p className="text-xl text-gray-600 mt-1">{job.companyName}</p>
          <div className="flex items-center space-x-2 mt-2 text-gray-500"><MapPinIcon className="w-5 h-5"/><span>{job.location?.qyteti}, {job.location?.qarku}</span></div>
        </div>
        <div className="text-right"><p className="text-2xl font-semibold text-indigo-600">{job.salary}</p><p className="text-sm text-gray-500">{job.contractType}</p></div>
      </div>
      {sideAd && (<a href={sideAd.linkUrl || '#'} target="_blank" rel="noreferrer" className="block my-4"><img src={sideAd.imageUrl} alt={sideAd.title} className="w-full rounded-lg shadow" /></a>)}
      <div className="mt-8 border-t pt-6">
        <h2 className="text-xl font-semibold text-gray-800 mb-4">Përshkrimi i Punës</h2>
        <p className="text-gray-700 whitespace-pre-wrap">{job.description}</p>
      </div>
      <div className="mt-8">
        <h2 className="text-xl font-semibold text-gray-800 mb-4">Kërkesat</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Eksperienca:</strong> {job.requirements?.experience}</li>
          <li><strong>Mosha:</strong> {job.requirements?.ageRange}</li>
          {job.requirements?.education && <li><strong>Arsimi:</strong> {job.requirements.education}</li>}
        </ul>
      </div>
      <Comments db={db} parentType="job" parentId={id} />
    </div>
  )
}

function CandidateDetail({ db }){
  const { id } = useParams()
  const [cand, setCand] = useState(null)
  const [ads, setAds] = useState([])
  useEffect(() => {
    const unsub = onSnapshot(doc(getFirestore(), 'candidates', id), d => setCand({ id: d.id, ...d.data() }))
    const unsubA = onSnapshot(collection(getFirestore(), 'ads'), snap => setAds(snap.docs.map(x=>({id:x.id,...x.data()}))))
    return () => {unsub(); unsubA()}
  }, [id])
  if(!cand) return <div>Duke ngarkuar…</div>
  const ctx = { category: cand.category, qarku: cand.location?.qarku, role: 'employer' }
  const sideAd = pickAd(ads, 'detail_sidebar', ctx)
  return (
    <div className="bg-white p-8 rounded-lg shadow-lg max-w-4xl mx-auto">
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">{cand.fullName}</h1>
          <p className="text-xl text-gray-600 mt-1">{cand.title}</p>
          <div className="flex items-center space-x-2 mt-2 text-gray-500"><MapPinIcon className="w-5 h-5"/><span>{cand.location?.qyteti}, {cand.location?.qarku}</span></div>
        </div>
        <div className="text-right"><p className="text-2xl font-semibold text-violet-600">{cand.expectedSalary}</p><p className="text-sm text-gray-500">Disponueshmëria: {cand.availability}</p></div>
      </div>
      {sideAd && (<a href={sideAd.linkUrl || '#'} target="_blank" rel="noreferrer" className="block my-4"><img src={sideAd.imageUrl} alt={sideAd.title} className="w-full rounded-lg shadow" /></a>)}
      <div className="mt-8 border-t pt-6">
        <h2 className="text-xl font-semibold text-gray-800 mb-4">Profili</h2>
        <p className="text-gray-700 whitespace-pre-wrap">{cand.description}</p>
      </div>
      <div className="mt-8">
        <h2 className="text-xl font-semibold text-gray-800 mb-4">Aftësi & Eksperiencë</h2>
        <ul className="list-disc list-inside space-y-2 text-gray-700">
          <li><strong>Eksperienca:</strong> {cand.experienceYears}+ vite</li>
          {Array.isArray(cand.skills)&&cand.skills.length>0 && (<li><strong>Aftësi:</strong> {cand.skills.join(', ')}</li>)}
        </ul>
      </div>
      <div className="mt-8 border-t pt-6">
        <h2 className="text-xl font-semibold text-gray-800 mb-4">Kontakt</h2>
        <p className="text-gray-700">
          {cand.contact?.phone && <>Tel: <a className="text-indigo-600 underline" href={"tel:" + cand.contact.phone}>{cand.contact.phone}</a><br/></>}
          {cand.contact?.email && <>Email: <a className="text-indigo-600 underline" href={"mailto:" + cand.contact.email}>{cand.contact.email}</a></>}
        </p>
      </div>
      <Comments db={db} parentType="candidate" parentId={id} />
    </div>
  )
}

function Comments({ db, parentType, parentId }){
  const [comments, setComments] = useState([])
  const [name, setName] = useState('')
  const [content, setContent] = useState('')
  const [msg, setMsg] = useState('')
  useEffect(() => {
    const qC = query(collection(db, 'comments'), where('parentType','==',parentType), where('parentId','==',parentId), where('status','==','approved'), orderBy('postedAt','desc'))
    const unsub = onSnapshot(qC, snap => setComments(snap.docs.map(d => ({ id:d.id, ...d.data() }))))
    return () => unsub()
  }, [db, parentType, parentId])
  const submit = async (e) => {
    e.preventDefault()
    if(!content.trim()) return
    try{
      await addDoc(collection(db,'comments'), { parentType, parentId, authorName: name || 'Anonim', content: content.trim(), postedAt: serverTimestamp(), status: 'pending' })
      setName(''); setContent(''); setMsg('Komenti u dërgua për miratim.')
    }catch(err){ console.error(err); setMsg('Gabim gjatë dërgimit të komentit.') }
  }
  return (
    <div className="mt-8">
      <h3 className="text-lg font-semibold mb-3">Komentet</h3>
      {comments.length === 0 && <p className="text-sm text-gray-500">Ende s’ka komente.</p>}
      <div className="space-y-3">
        {comments.map(c => (
          <div key={c.id} className="bg-gray-50 border rounded p-3">
            <div className="text-sm text-gray-600 mb-1"><b>{c.authorName}</b> • {timeSince(c.postedAt?.toDate ? c.postedAt.toDate() : c.postedAt)}</div>
            <div className="text-gray-800 whitespace-pre-wrap">{c.content}</div>
          </div>
        ))}
      </div>
      <form onSubmit={submit} className="mt-4 space-y-2">
        <input placeholder="Emri (opsional)" value={name} onChange={e=>setName(e.target.value)} className="w-full border rounded px-3 py-2"/>
        <textarea placeholder="Shkruaj një koment…" value={content} onChange={e=>setContent(e.target.value)} rows={3} className="w-full border rounded px-3 py-2"/>
        {msg && <div className="text-sm">{msg}</div>}
        <div className="text-right"><button className="px-4 py-2 rounded bg-indigo-600 text-white">Dërgo Komentin</button></div>
      </form>
    </div>
  )
}

function PostJob({ db }){
  const nav = useNavigate()
  const [form, setForm] = useState({
    companyName:'', nipt:'', title:'', positionsOpen:1, category:KATEGORITE[0],
    location:{ qarku:QARQET[0], qyteti:'', adresa:'' }, salary:'', contractType:'Kohë e plotë',
    description:'', requirements:{ ageRange:'', experience:'', education:'' }
  })
  const [loading, setLoading] = useState(false); const [msg,setMsg] = useState('')
  const onChange = (e) => {
    const { name, value } = e.target
    if(name.includes('.')){ const [p,c]=name.split('.'); setForm(prev=>({ ...prev, [p]: { ...prev[p], [c]: value } })) } else setForm(prev=>({ ...prev, [name]: value }))
  }
  const handleSubmit = async (e) => {
    e.preventDefault(); setLoading(true); setMsg('')
  }

    try{
      const expires = new Date(); expires.setDate(expires.getDate() + 30)
      await addDoc(collection(db,'jobs'), { ...form, status: 'pending', postedAt: serverTimestamp(), expiresAt: Timestamp.fromDate(expires) })
      setMsg('Dërguar për miratim.'); setTimeout(()=> nav('/'), 800)
    }catch(err){ console.error(err); setMsg('Gabim gjatë postimit.') } finally { setLoading(false) }
  }
  return (
    <div className="max-w-2xl mx-auto bg-white p-8 rounded-lg shadow-lg">
      <h2 className="text-2xl font-bold text-gray-800 mb-6">Krijo një Njoftim të Ri Pune</h2>
      <form onSubmit={handleSubmit} className="space-y-6">
        <fieldset className="border p-4 rounded-md">
          <legend className="text-sm font-medium text-gray-700 px-2">Të Dhënat e Subjektit</legend>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div><label className="block text-sm">Emri i Subjektit</label><input name="companyName" value={form.companyName} onChange={onChange} required className="mt-1 block w-full border rounded-md px-3 py-2"/></div>
            <div><label className="block text-sm">NIPT</label><input name="nipt" value={form.nipt} onChange={onChange} required className="mt-1 block w-full border rounded-md px-3 py-2"/></div>
          </div>
        </fieldset>
        <fieldset className="border p-4 rounded-md">
          <legend className="text-sm font-medium text-gray-700 px-2">Detajet e Njoftimit</legend>
          <div><label className="block text-sm">Titulli i Pozicionit</label><input name="title" value={form.title} onChange={onChange} required className="mt-1 block w-full border rounded-md px-3 py-2"/></div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-4">
            <div><label className="block text-sm">Kategoria</label><select name="category" value={form.category} onChange={onChange} className="mt-1 block w-full border rounded-md px-3 py-2">{KATEGORITE.map(c=><option key={c}>{c}</option>)}</select></div>
            <div><label className="block text-sm">Vende të Lira</label><input type="number" name="positionsOpen" min="1" value={form.positionsOpen} onChange={onChange} className="mt-1 block w-full border rounded-md px-3 py-2"/></div>
          </div>
        </fieldset>
        <fieldset className="border p-4 rounded-md">
          <legend className="text-sm font-medium text-gray-700 px-2">Vendndodhja</legend>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div><label className="block text-sm">Qarku</label><select name="location.qarku" value={form.location.qarku} onChange={onChange} className="mt-1 block w-full border rounded-md px-3 py-2">{QARQET.map(q=><option key={q}>{q}</option>)}</select></div>
            <div><label className="block text-sm">Qyteti</label><input name="location.qyteti" value={form.location.qyteti} onChange={onChange} required className="mt-1 block w-full border rounded-md px-3 py-2"/></div>
          </div>
        </fieldset>
        <fieldset className="border p-4 rounded-md">
          <legend className="text-sm font-medium text-gray-700 px-2">Kushtet</legend>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div><label className="block text-sm">Eksperienca</label><input name="requirements.experience" value={form.requirements.experience} onChange={onChange} placeholder="p.sh. Mbi 2 vjet" required className="mt-1 block w-full border rounded-md px-3 py-2"/></div>
            <div><label className="block text-sm">Mosha</label><input name="requirements.ageRange" value={form.requirements.ageRange} onChange={onChange} placeholder="p.sh. 25-35 vjeç" className="mt-1 block w-full border rounded-md px-3 py-2"/></div>
          </div>
          <div className="mt-4"><label className="block text-sm">Arsimi (Opsionale)</label><input name="requirements.education" value={form.requirements.education} onChange={onChange} placeholder="p.sh. I lartë, Master" className="mt-1 block w-full border rounded-md px-3 py-2"/></div>
        </fieldset>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div><label className="block text-sm">Paga</label><input name="salary" value={form.salary} onChange={onChange} required className="mt-1 block w-full border rounded-md px-3 py-2"/></div>
          <div><label className="block text-sm">Lloji i Kontratës</label><select name="contractType" value={form.contractType} onChange={onChange} className="mt-1 block w-full border rounded-md px-3 py-2"><option>Kohë e plotë</option><option>Kohë e pjesshme</option><option>Sezonale</option><option>Praktikë / Internship</option></select></div>
        </div>
        <div><label className="block text-sm">Përshkrimi i Plotë i Punës</label><textarea name="description" rows="4" value={form.description} onChange={onChange} required className="mt-1 block w-full border rounded-md px-3 py-2"/></div>
        {msg && <p className="text-sm mt-1">{msg}</p>}
        <div className="text-right"><button disabled={loading} className="px-6 py-2 rounded bg-indigo-600 text-white">{loading?'Duke Postuar...':'Posto Njoftimin'}</button></div>
      </form>
    </div>
  )
}

function PostCandidate({ db }){
  const nav = useNavigate()
  const [form, setForm] = useState({
    fullName:'', title:'', category:KATEGORITE[0],
    location:{ qarku:QARQET[0], qyteti:'' },
    experienceYears:0, skillsText:'', expectedSalary:'', availability:'Menjëherë',
    description:'', contact:{ phone:'', email:'' }
  })
  const [loading, setLoading] = useState(false); const [msg,setMsg] = useState('')
  const onChange = (e) => {
    const { name, value } = e.target
    if(name.includes('.')){ const [p,c]=name.split('.'); setForm(prev=>({ ...prev, [p]: { ...prev[p], [c]: value } })) } else setForm(prev=>({ ...prev, [name]: value }))
  }
  const handleSubmit = async (e) => {
    e.preventDefault(); setLoading(true); setMsg('')
    try{
      const expires = new Date(); expires.setDate(expires.getDate() + 60)
      const payload = { ...form }
      payload.skills = (payload.skillsText || '').split(',').map(s=>s.trim()).filter(Boolean)
      delete payload.skillsText
      await addDoc(collection(db,'candidates'), { ...payload, status: 'pending', postedAt: serverTimestamp(), expiresAt: Timestamp.fromDate(expires) })
      setMsg('Dërguar për miratim.'); setTimeout(()=> nav('/'), 800)
    }catch(err){ console.error(err); setMsg('Gabim gjatë postimit.') } finally { setLoading(false) }
  }
  return (
    <div className="max-w-2xl mx-auto bg-white p-8 rounded-lg shadow-lg">
      <h2 className="text-2xl font-bold text-gray-800 mb-6">Krijo Profil Kandidati (CV)</h2>
      <form onSubmit={handleSubmit} className="space-y-6">
        <fieldset className="border p-4 rounded-md">
          <legend className="text-sm font-medium text-gray-700 px-2">Të Dhënat Personale</legend>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div><label className="block text-sm">Emri i plotë</label><input name="fullName" value={form.fullName} onChange={onChange} required className="mt-1 block w-full border rounded-md px-3 py-2"/></div>
            <div><label className="block text-sm">Pozicioni i dëshiruar</label><input name="title" value={form.title} onChange={onChange} required className="mt-1 block w-full border rounded-md px-3 py-2"/></div>
          </div>
        </fieldset>
        <fieldset className="border p-4 rounded-md">
          <legend className="text-sm font-medium text-gray-700 px-2">Profili profesional</legend>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div><label className="block text-sm">Kategoria</label><select name="category" value={form.category} onChange={onChange} className="mt-1 block w-full border rounded-md px-3 py-2">{KATEGORITE.map(c=><option key={c}>{c}</option>)}</select></div>
            <div><label className="block text-sm">Vitet e eksperiencës</label><input type="number" name="experienceYears" min="0" value={form.experienceYears} onChange={onChange} className="mt-1 block w-full border rounded-md px-3 py-2"/></div>
          </div>
          <div className="mt-4"><label className="block text-sm">Aftësi (ndarë me presje)</label><input name="skillsText" value={form.skillsText} onChange={onChange} className="mt-1 block w-full border rounded-md px-3 py-2"/></div>
        </fieldset>
        <fieldset className="border p-4 rounded-md">
          <legend className="text-sm font-medium text-gray-700 px-2">Vendndodhja</legend>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div><label className="block text-sm">Qarku</label><select name="location.qarku" value={form.location.qarku} onChange={onChange} className="mt-1 block w-full border rounded-md px-3 py-2">{QARQET.map(q=><option key={q}>{q}</option>)}</select></div>
            <div><label className="block text-sm">Qyteti</label><input name="location.qyteti" value={form.location.qyteti} onChange={onChange} required className="mt-1 block w-full border rounded-md px-3 py-2"/></div>
          </div>
        </fieldset>
        <fieldset className="border p-4 rounded-md">
          <legend className="text-sm font-medium text-gray-700 px-2">Detaje</legend>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div><label className="block text-sm">Pritshmëri page</label><input name="expectedSalary" value={form.expectedSalary} onChange={onChange} className="mt-1 block w-full border rounded-md px-3 py-2"/></div>
            <div><label className="block text-sm">Disponueshmëria</label><input name="availability" value={form.availability} onChange={onChange} className="mt-1 block w-full border rounded-md px-3 py-2"/></div>
          </div>
          <div className="mt-4"><label className="block text-sm">Bio / Përshkrimi</label><textarea name="description" rows="4" value={form.description} onChange={onChange} className="mt-1 block w-full border rounded-md px-3 py-2"/></div>
        </fieldset>
        <fieldset className="border p-4 rounded-md">
          <legend className="text-sm font-medium text-gray-700 px-2">Kontakt</legend>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div><label className="block text-sm">Telefon</label><input name="contact.phone" value={form.contact.phone} onChange={onChange} className="mt-1 block w-full border rounded-md px-3 py-2"/></div>
            <div><label className="block text-sm">Email</label><input type="email" name="contact.email" value={form.contact.email} onChange={onChange} className="mt-1 block w-full border rounded-md px-3 py-2"/></div>
          </div>
        </fieldset>
        {msg && <p className="text-sm mt-1">{msg}</p>}
        <div className="text-right"><button disabled={loading} className="px-6 py-2 rounded bg-violet-600 text-white">{loading?'Duke Postuar...':'Posto Profilin'}</button></div>
      </form>
    </div>
  )
}

function AdminGate({ children }){
  const [checking, setChecking] = useState(true)
  const [isOk, setOk] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [err, setErr] = useState('')
  useEffect(() => {
    (async () => {
      try{
        await initFirebase()
        const { getAuth, onAuthStateChanged } = await import('firebase/auth')
        const auth = getAuth()
        onAuthStateChanged(auth, async (u) => {
          if(u){
            const adminDoc = await getDoc(doc(getFirestore(), 'admins', u.uid))
            if(adminDoc.exists()){ setOk(true); setChecking(false); return }
          }
          setChecking(false)
        })
      }catch(e){ console.error(e); setChecking(false) }
    })()
  }, [])
  const submit = async (e) => {
    e.preventDefault(); setErr('')
    try{
      await adminSignIn(email, password)
      const { getAuth } = await import('firebase/auth')
      const u = getAuth().currentUser
      const adminDoc = await getDoc(doc(getFirestore(), 'admins', u.uid))
      if(adminDoc.exists()){ setOk(true) } else { setErr('Ky përdorues nuk është admin (admins/{uid} mungon).') }
    }catch(e){ console.error(e); setErr('Login dështoi. ' + (e.message||'')) }
  }
  if(checking) return <div className="p-6">Duke verifikuar…</div>
  if(!isOk){
    return (
      <div className="max-w-sm mx-auto bg-white p-6 rounded shadow">
        <h2 className="text-xl font-semibold mb-2">Hyrje Admin</h2>
        <form onSubmit={submit} className="grid gap-3">
          <input type="email" placeholder="Email" value={email} onChange={e=>setEmail(e.target.value)} className="border rounded px-3 py-2"/>
          <input type="password" placeholder="Password" value={password} onChange={e=>setPassword(e.target.value)} className="border rounded px-3 py-2"/>
          {err && <div className="text-sm text-red-600">{err}</div>}
          <div className="text-right"><button className="px-4 py-2 rounded bg-indigo-600 text-white">Hyr</button></div>
        </form>
      </div>
    )
  }
  return <>{children}</>
}

function AdminPanel({ db }){
  const [tab, setTab] = useState('jobs_pending')
  const [jobs, setJobs] = useState([])
  const [cands, setCands] = useState([])
  const [ads, setAds] = useState([])
  const [comments, setComments] = useState([])

  useEffect(() => {
    const unsubJ = onSnapshot(collection(db,'jobs'), snap => setJobs(snap.docs.map(d=>({id:d.id, ...d.data()}))))
    const unsubC = onSnapshot(collection(db,'candidates'), snap => setCands(snap.docs.map(d=>({id:d.id, ...d.data()}))))
    const unsubA = onSnapshot(collection(db,'ads'), snap => setAds(snap.docs.map(d=>({id:d.id, ...d.data()}))))
    const unsubM = onSnapshot(collection(db,'comments'), snap => setComments(snap.docs.map(d=>({id:d.id, ...d.data()}))))
    return () => {unsubJ(); unsubC(); unsubA(); unsubM()}
  }, [db])

  const now = new Date()
  const filt = (arr, state) => arr.filter(it => {
    const ex = it.expiresAt?.toDate ? it.expiresAt.toDate() : (it.expiresAt? new Date(it.expiresAt): null)
    const expired = ex ? ex < now : false
    if(state==='expired') return expired && it.status !== 'deleted'
    if(expired) return false
    return it.status === state
  })

  const tabs = [
    ['jobs_pending','Jobs: PENDING'],['jobs_approved','Jobs: APPROVED'],['jobs_hidden','Jobs: HIDDEN'],['jobs_expired','Jobs: EXPIRED'],
    ['cands_pending','Candidates: PENDING'],['cands_approved','Candidates: APPROVED'],['cands_hidden','Candidates: HIDDEN'],['cands_expired','Candidates: EXPIRED'],
    ['ads_pending','Ads: PENDING'],['ads_approved','Ads: APPROVED'],['ads_hidden','Ads: HIDDEN'],['ads_expired','Ads: EXPIRED'],
    ['comments_pending','Comments: PENDING'],['comments_approved','Comments: APPROVED']
  ]

  const group = tab.split('_')[0]
  const state = tab.split('_')[1]

  const list = group==='jobs'? filt(jobs,state) : group==='cands'? filt(cands,state)
              : group==='ads'? ads.filter(a => {
                  const en = a.endAt?.toDate ? a.endAt.toDate() : (a.endAt? new Date(a.endAt): null)
                  const expired = en ? en < now : false
                  if(state==='expired') return expired && a.status!=='deleted'
                  if(expired) return false
                  return a.status === state
                })
              : comments.filter(m => m.status === state)

  const approve = async (id, g) => updateDoc(doc(db, g, id), { status:'approved' })
  const hide = async (id, g) => updateDoc(doc(db, g, id), { status:'hidden' })
  const hardDelete = async (id, g) => deleteDoc(doc(db, g, id))
  const up = (id, g, patch) => updateDoc(doc(db,g,id), patch)

  const [newAd, setNewAd] = useState({
    title:'', imageUrl:'', linkUrl:'', body:'',
    placements:'home_top', targetsRole:'any', targetsCategory:'', targetsQarku:'',
    priority:1, startAt:'', endAt:''
  })
  const createAd = async (e) => {
    e.preventDefault()
    const placements = newAd.placements.split(',').map(s=>s.trim()).filter(Boolean)
    const cat = newAd.targetsCategory.split(',').map(s=>s.trim()).filter(Boolean)
    const qar = newAd.targetsQarku.split(',').map(s=>s.trim()).filter(Boolean)
    const payload = {
      title: newAd.title, imageUrl: newAd.imageUrl, linkUrl: newAd.linkUrl, body: newAd.body,
      placements,
      targets: { role: newAd.targetsRole || 'any', category: cat, qarku: qar },
      priority: Number(newAd.priority)||0,
      status: 'pending',
      startAt: newAd.startAt ? Timestamp.fromDate(new Date(newAd.startAt)) : null,
      endAt: newAd.endAt ? Timestamp.fromDate(new Date(newAd.endAt)) : null
    }
    await addDoc(collection(db,'ads'), payload)
    alert('Reklama u shtua si PENDING.')
  }

  const handleImport = async (file, target) => {
    const ext = (file.name || '').toLowerCase().split('.').pop()
    let rows = []
    if(ext === 'csv'){
      const text = await file.text()
      const parsed = Papa.parse(text, { header: true })
      rows = parsed.data
    } else {
      const buf = await file.arrayBuffer()
      const wb = XLSX.read(buf, { type: 'array' })
      const ws = wb.Sheets[wb.SheetNames[0]]
      rows = XLSX.utils.sheet_to_json(ws)
    }
    for(const r of rows){
      if(target === 'ads'){
        const placements = (r.placements || '').toString().split(',').map(s=>s.trim()).filter(Boolean)
        const cat = (r.targetsCategory || '').toString().split(',').map(s=>s.trim()).filter(Boolean)
        const qar = (r.targetsQarku || '').toString().split(',').map(s=>s.trim()).filter(Boolean)
        await addDoc(collection(db,'ads'), {
          title: r.title || '',
          imageUrl: r.imageUrl || '',
          linkUrl: r.linkUrl || '',
          body: r.body || '',
          placements,
          targets: { role: r.targetsRole || 'any', category: cat, qarku: qar },
          priority: Number(r.priority || 0),
          status: 'pending',
          startAt: r.startAt ? Timestamp.fromDate(new Date(r.startAt)) : null,
          endAt: r.endAt ? Timestamp.fromDate(new Date(r.endAt)) : null
        })
      } else if(target === 'jobs'){
        const expires = new Date(); expires.setDate(expires.getDate() + 30)
        await addDoc(collection(db,'jobs'), {
          companyName: r.companyName || '',
          nipt: r.nipt || '',
          title: r.title || '',
          positionsOpen: Number(r.positionsOpen || 1),
          category: r.category || 'Tjetër',
          location: { qarku: r.qarku || '', qyteti: r.qyteti || '', adresa: r.adresa || '' },
          salary: r.salary || '',
          contractType: r.contractType || 'Kohë e plotë',
          description: r.description || '',
          requirements: { ageRange: r.ageRange || '', experience: r.experience || '', education: r.education || '' },
          status: 'pending',
          postedAt: serverTimestamp(),
          expiresAt: Timestamp.fromDate(expires)
        })
      } else if(target === 'candidates'){
        const expires = new Date(); expires.setDate(expires.getDate() + 60)
        const skills = (r.skills || '').toString().split(',').map(s=>s.trim()).filter(Boolean)
        await addDoc(collection(db,'candidates'), {
          fullName: r.fullName || '',
          title: r.title || '',
          category: r.category || 'Tjetër',
          location: { qarku: r.qarku || '', qyteti: r.qyteti || '' },
          experienceYears: Number(r.experienceYears || 0),
          skills,
          expectedSalary: r.expectedSalary || '',
          availability: r.availability || 'Menjëherë',
          description: r.description || '',
          contact: { phone: r.phone || '', email: r.email || '' },
          status: 'pending',
          postedAt: serverTimestamp(),
          expiresAt: Timestamp.fromDate(expires)
        })
      } else if(target === 'comments'){
        await addDoc(collection(db,'comments'), {
          parentType: r.parentType || 'job',
          parentId: r.parentId || '',
          authorName: r.authorName || 'Anonim',
          content: r.content || '',
          postedAt: serverTimestamp(),
          status: 'pending'
        })
      }
    }
    alert('Importi u krye për: ' + target)
  }

  const renderItem = (item) => {
    if(group==='jobs'){
      return (<>
        <div className="font-semibold text-lg">{item.title} <span className="text-sm text-gray-500">({item.companyName})</span></div>
        <div className="text-sm text-gray-600 truncate">{item.location?.qyteti}, {item.location?.qarku} — {item.category} — {item.contractType}</div>
        <div className="text-sm text-gray-600">Paga: {item.salary}</div>
      </>)
    } else if(group==='cands'){
      return (<>
        <div className="font-semibold text-lg">{item.fullName} <span className="text-sm text-gray-500">({item.title})</span></div>
        <div className="text-sm text-gray-600 truncate">{item.location?.qyteti}, {item.location?.qarku} — {item.category}</div>
        <div className="text-sm text-gray-600">Eksperiencë: {item.experienceYears}+ vite{Array.isArray(item.skills)&&item.skills.length>0?(' — Aftësi: ' + item.skills.join(', ')):''}</div>
      </>)
    } else if(group==='ads'){
      return (<>
        <div className="font-semibold text-lg">{item.title}</div>
        <div className="text-sm text-gray-600 truncate">Placements: {(item.placements||[]).join(', ')}</div>
        <div className="text-sm text-gray-600 truncate">Targets: role={item.targets?.role||'any'}, cat={(item.targets?.category||[]).join('|')}, qark={(item.targets?.qarku||[]).join('|')}</div>
        {item.imageUrl && <img src={item.imageUrl} alt="" className="mt-2 max-h-24 rounded"/>}
      </>)
    } else {
      return (<>
        <div className="font-semibold text-lg">{item.authorName}</div>
        <div className="text-sm text-gray-600 truncate">{item.parentType} → {item.parentId}</div>
        <div className="text-sm text-gray-700 mt-1">{item.content}</div>
      </>)
    }
  }

  const group = tab.split('_')[0]
  const state = tab.split('_')[1]

  const list = group==='jobs'? filt(jobs,state) : group==='cands'? filt(cands,state)
              : group==='ads'? ads.filter(a => {
                  const en = a.endAt?.toDate ? a.endAt.toDate() : (a.endAt? new Date(a.endAt): null)
                  const expired = en ? en < now : false
                  if(state==='expired') return expired && a.status!=='deleted'
                  if(expired) return false
                  return a.status === state
                })
              : comments.filter(m => m.status === state)

  return (
    <div className="container mx-auto p-2 md:p-4">
      <h1 className="text-2xl font-bold mb-4">Paneli i Adminit</h1>

      <div className="bg-white border rounded p-4 mb-6">
        <div className="font-semibold mb-2">Krijo Reklamë</div>
        <form onSubmit={createAd} className="grid md:grid-cols-2 gap-2">
          <input placeholder="Titulli" value={newAd.title} onChange={e=>setNewAd({...newAd,title:e.target.value})} className="border rounded px-3 py-2"/>
          <input placeholder="Image URL" value={newAd.imageUrl} onChange={e=>setNewAd({...newAd,imageUrl:e.target.value})} className="border rounded px-3 py-2"/>
          <input placeholder="Link URL" value={newAd.linkUrl} onChange={e=>setNewAd({...newAd,linkUrl:e.target.value})} className="border rounded px-3 py-2"/>
          <input placeholder="Placements (p.sh. home_top,home_inline,detail_sidebar)" value={newAd.placements} onChange={e=>setNewAd({...newAd,placements:e.target.value})} className="border rounded px-3 py-2 md:col-span-2"/>
          <input placeholder="Target Category (lista me presje)" value={newAd.targetsCategory} onChange={e=>setNewAd({...newAd,targetsCategory:e.target.value})} className="border rounded px-3 py-2"/>
          <input placeholder="Target Qarku (lista me presje)" value={newAd.targetsQarku} onChange={e=>setNewAd({...newAd,targetsQarku:e.target.value})} className="border rounded px-3 py-2"/>
          <select value={newAd.targetsRole} onChange={e=>setNewAd({...newAd,targetsRole:e.target.value})} className="border rounded px-3 py-2">
            <option value="any">any</option><option value="employer">employer</option><option value="candidate">candidate</option>
          </select>
          <input placeholder="Prioritet (numër)" value={newAd.priority} onChange={e=>setNewAd({...newAd,priority:e.target.value})} className="border rounded px-3 py-2"/>
          <input type="datetime-local" placeholder="StartAt" value={newAd.startAt} onChange={e=>setNewAd({...newAd,startAt:e.target.value})} className="border rounded px-3 py-2"/>
          <input type="datetime-local" placeholder="EndAt" value={newAd.endAt} onChange={e=>setNewAd({...newAd,endAt:e.target.value})} className="border rounded px-3 py-2"/>
          <textarea placeholder="Body (opsional)" value={newAd.body} onChange={e=>setNewAd({...newAd,body:e.target.value})} className="border rounded px-3 py-2 md:col-span-2"/>
          <div className="md:col-span-2 text-right"><button className="px-4 py-2 rounded bg-indigo-600 text-white">Shto Reklamën</button></div>
        </form>
      </div>

      <div className="bg-white border rounded p-4 mb-6">
        <div className="font-semibold mb-2">Import nga Excel/CSV</div>
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2"><input type="file" accept=".csv,.xlsx,.xls" onChange={(e)=> e.target.files[0] && handleImport(e.target.files[0],'jobs')} /> <span>Importo Jobs</span></label>
          <label className="flex items-center gap-2"><input type="file" accept=".csv,.xlsx,.xls" onChange={(e)=> e.target.files[0] && handleImport(e.target.files[0],'candidates')} /> <span>Importo Candidates</span></label>
          <label className="flex items-center gap-2"><input type="file" accept=".csv,.xlsx,.xls" onChange={(e)=> e.target.files[0] && handleImport(e.target.files[0],'ads')} /> <span>Importo Ads</span></label>
          <label className="flex items-center gap-2"><input type="file" accept=".csv,.xlsx,.xls" onChange={(e)=> e.target.files[0] && handleImport(e.target.files[0],'comments')} /> <span>Importo Komente</span></label>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 mb-4">
        {tabs.map(([key,label]) => (
          <button key={key} onClick={()=>setTab(key)} className={`px-3 py-2 rounded border ${tab===key?'bg-indigo-600 text-white':'bg-white'}`}>{label}</button>
        ))}
      </div>

      <div className="grid gap-3">
        {list.map(item => (
          <div key={item.id} className="bg-white border rounded p-4">
            <div className="flex justify-between items-start">
              <div className="min-w-0">{renderItem(item)}</div>
              <div className="flex gap-2 shrink-0">
                {group!=='comments' && item.status!=='approved' && <button onClick={()=>approve(item.id, group==='jobs'?'jobs':group==='cands'?'candidates':'ads')} className="px-3 py-1 rounded bg-green-600 text-white text-sm">Approve</button>}
                {group!=='comments' && item.status!=='hidden' && <button onClick={()=>hide(item.id, group==='jobs'?'jobs':group==='cands'?'candidates':'ads')} className="px-3 py-1 rounded bg-yellow-500 text-white text-sm">Hide</button>}
                <button onClick={()=>hardDelete(item.id, group==='jobs'?'jobs':group==='cands'?'candidates':group==='ads'?'ads':'comments')} className="px-3 py-1 rounded bg-red-600 text-white text-sm">Delete</button>
              </div>
            </div>
          </div>
        ))}
        {list.length===0 && <div className="text-gray-500">Asnjë rekord në këtë tab.</div>}
      </div>
    </div>
  )
}

function PublicImport({ db }){
  const [target, setTarget] = useState('jobs')
  const [msg, setMsg] = useState('')
  const importFile = async (file) => {
    if(!file) return
    const ext = (file.name || '').toLowerCase().split('.').pop()
    let rows = []
    if(ext === 'csv'){
      const text = await file.text()
      const parsed = Papa.parse(text, { header: true })
      rows = parsed.data
    } else {
      const buf = await file.arrayBuffer()
      const wb = XLSX.read(buf, { type: 'array' })
      const ws = wb.Sheets[wb.SheetNames[0]]
      rows = XLSX.utils.sheet_to_json(ws)
    }
    for(const r of rows){
      if(target === 'jobs'){
        const expires = new Date(); expires.setDate(expires.getDate() + 30)
        await addDoc(collection(db,'jobs'), {
          companyName: r.companyName || '', nipt: r.nipt || '',
          title: r.title || '', positionsOpen: Number(r.positionsOpen || 1),
          category: r.category || 'Tjetër',
          location: { qarku: r.qarku || '', qyteti: r.qyteti || '', adresa: r.adresa || '' },
          salary: r.salary || '', contractType: r.contractType || 'Kohë e plotë',
          description: r.description || '',
          requirements: { ageRange: r.ageRange || '', experience: r.experience || '', education: r.education || '' },
          status: 'pending', postedAt: serverTimestamp(), expiresAt: Timestamp.fromDate(expires)
        })
      } else {
        const expires = new Date(); expires.setDate(expires.getDate() + 60)
        const skills = (r.skills || '').toString().split(',').map(s=>s.trim()).filter(Boolean)
        await addDoc(collection(db,'candidates'), {
          fullName: r.fullName || '', title: r.title || '', category: r.category || 'Tjetër',
          location: { qarku: r.qarku || '', qyteti: r.qyteti || '' },
          experienceYears: Number(r.experienceYears || 0),
          skills, expectedSalary: r.expectedSalary || '', availability: r.availability || 'Menjëherë',
          description: r.description || '',
          contact: { phone: r.phone || '', email: r.email || '' },
          status: 'pending', postedAt: serverTimestamp(), expiresAt: Timestamp.fromDate(expires)
        })
      }
    }
    setMsg('Importi u krye. Rekordet do të publikohen pasi të miratohen nga admini.')
  }
  return (
    <div className="max-w-xl mx-auto bg-white p-6 rounded shadow">
      <h2 className="text-xl font-semibold mb-2">Import nga Excel/CSV (Publik)</h2>
      <p className="text-sm text-gray-600 mb-4">Për kompani me shumë njoftime/profila. Rekordet futen si <b>PENDING</b> dhe miratohen nga admini.</p>
      <div className="flex items-center gap-3 mb-3">
        <label className="flex items-center gap-2"><input type="radio" checked={target==='jobs'} onChange={()=>setTarget('jobs')} /> Jobs</label>
        <label className="flex items-center gap-2"><input type="radio" checked={target==='cands'} onChange={()=>setTarget('cands')} /> Candidates</label>
      </div>
      <input type="file" accept=".csv,.xlsx,.xls" onChange={(e)=> importFile(e.target.files[0])} />
      <div className="text-xs text-gray-600 mt-3">
        Shembull kolona (CSV/XLSX):<br/>
        Jobs: companyName,nipt,title,positionsOpen,category,qarku,qyteti,adresa,salary,contractType,description,experience,ageRange,education<br/>
        Candidates: fullName,title,category,qarku,qyteti,experienceYears,skills,expectedSalary,availability,description,phone,email
      </div>
      {msg && <div className="mt-3 text-green-700">{msg}</div>}
    </div>
  )
}

function Footer(){
  return (
    <footer className="bg-white mt-12 border-t">
      <div className="container mx-auto py-6 px-4 md:px-6 text-center text-gray-500">
        <p>&copy; {new Date().getFullYear()} KushKerkonGjen – Portali i Punës. Të gjitha të drejtat të rezervuara.</p>
        <p className="text-sm mt-2">Live me Firestore. Admini te /admin.</p>
      </div>
    </footer>
  )
}
