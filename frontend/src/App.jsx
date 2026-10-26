import { useEffect, useState } from 'react'
import { api } from './lib/api.js'
import './App.css'

export default function App() {
  const [connection, setConnection] = useState({ state: 'connecting', locations: [], message: '' })

  useEffect(() => {
    const controller = new AbortController()
    Promise.all([
      api('/meta', { signal: controller.signal }),
      api('/locations', { signal: controller.signal }),
    ]).then(([, locations]) => {
      setConnection({ state: 'connected', locations: locations.items, message: '' })
    }).catch(error => {
      if (error.name !== 'AbortError') setConnection({ state: 'error', locations: [], message: error.message })
    })
    return () => controller.abort()
  }, [])

  return (
    <main className="workspace">
      <header><span className="brand-mark" aria-hidden="true">U</span><strong>UFeedback</strong><span className="tag">Team 09 · Development starter</span></header>
      <section className="intro">
        <p className="eyebrow">CAMPUS FEEDBACK THAT GETS ACTED ON</p>
        <h1>One shared starting point.</h1>
        <p className="lead">The project foundation is ready for the team. Build the student experience, staff workspace, and AI triage against the same API.</p>
      </section>
      <section className="connection" aria-live="polite">
        <span className="indicator" data-state={connection.state} aria-hidden="true" />
        <div><strong>{connection.state === 'connected' ? 'Connected to the backend' : connection.state === 'error' ? 'Backend connection needs attention' : 'Connecting to the backend…'}</strong>
          <p>{connection.state === 'connected' ? `${connection.locations.length} campus locations available. Local database and API are responding.` : connection.message || 'Checking the shared development API.'}</p>
        </div>
      </section>
      <section className="modules" aria-label="Team work areas">
        <article><span className="number">01</span><h2>Student & staff UI</h2><p>Build reporting, tracking, login, the triage inbox, and insights here.</p><span className="module-state">Ready for frontend development</span></article>
        <article><span className="number">02</span><h2>Backend & data</h2><p>Authentication, reports, internal tickets, status history, and statistics are implemented.</p><span className="module-state">Core API implemented</span></article>
        <article><span className="number">03</span><h2>AI & evaluation</h2><p>Use the isolated AI module and starter cases to implement useful, reviewable triage.</p><span className="module-state">Live AI integration pending</span></article>
      </section>
      <footer>This is a development starter. Student and staff product pages are the next deliverable.</footer>
    </main>
  )
}
