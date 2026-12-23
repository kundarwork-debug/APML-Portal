import { useCallback, useEffect, useState } from 'react'
import { Activity, AlertTriangle, CheckCircle2, Clock3, ExternalLink, RefreshCw, ShieldCheck, XCircle } from 'lucide-react'
import './UtilitySystem.css'
import './QualityMonitor.css'

const RUNS_API = 'https://api.github.com/repos/kundarwork-debug/APML-Portal/actions/workflows/quality-monitor.yml/runs?per_page=10'
const GITHUB_ACTIONS = 'https://github.com/kundarwork-debug/APML-Portal/actions/workflows/quality-monitor.yml'
const formatDate = value => value ? new Date(value).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '—'
const statusLabel = run => run.status === 'completed' ? (run.conclusion === 'success' ? 'Passed' : run.conclusion === 'failure' ? 'Failed' : run.conclusion || 'Completed') : run.status === 'in_progress' ? 'Running' : run.status === 'queued' ? 'Queued' : run.status || 'Unknown'
const statusTone = run => run.status !== 'completed' ? 'is-warn' : run.conclusion === 'success' ? 'is-good' : run.conclusion === 'failure' ? 'is-bad' : ''
const jobTone = job => job.conclusion === 'success' ? 'is-good' : job.conclusion === 'failure' ? 'is-bad' : job.status === 'in_progress' ? 'is-warn' : ''
function StatusIcon({ run }) {
  return run.status === 'completed'
    ? (run.conclusion === 'success' ? <CheckCircle2 size={14} aria-hidden="true" /> : <XCircle size={14} aria-hidden="true" />)
    : run.status === 'in_progress'
      ? <RefreshCw size={14} className="ut-spin" aria-hidden="true" />
      : <Clock3 size={14} aria-hidden="true" />
}

export default function QualityMonitor() {
  const [runs, setRuns] = useState([])
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState('')
  const [updated, setUpdated] = useState(null)
  const [jobs, setJobs] = useState([])
  const [jobsError, setJobsError] = useState('')

  useEffect(() => {
    document.title = 'Quality Monitor | APML Portal'
  }, [])

  const load = useCallback(async () => {
    setBusy(true)
    setError('')
    try {
      const response = await fetch(RUNS_API, { headers: { Accept: 'application/vnd.github+json' }, cache: 'no-store' })
      if (!response.ok) {
        if (response.status === 404) throw new Error('GitHub could not find the workflow runs. The repository may be private, Actions may be disabled, or the first run has not been created yet.')
        if (response.status === 403) throw new Error('GitHub API rate limit reached. Please try again in a few minutes.')
        throw new Error('GitHub returned HTTP ' + response.status + '.')
      }
      const data = await response.json()
      const items = Array.isArray(data.workflow_runs) ? data.workflow_runs : []
      setRuns(items)
      setUpdated(new Date())
      if (items[0]?.id) {
        try {
          const jobResponse = await fetch('https://api.github.com/repos/kundarwork-debug/APML-Portal/actions/runs/' + items[0].id + '/jobs', { headers: { Accept: 'application/vnd.github+json' }, cache: 'no-store' })
          if (jobResponse.ok) { const jobData = await jobResponse.json(); setJobs(jobData.jobs || []); setJobsError('') }
          else { setJobs([]); setJobsError('Individual check details are not available yet.') }
        } catch { setJobs([]); setJobsError('Could not load individual check details.') }
      } else { setJobs([]); setJobsError('No workflow runs have been recorded yet.') }
    } catch (e) { setError(e.message || 'Could not load GitHub Actions.') }
    finally { setBusy(false) }
  }, [])

  useEffect(() => { load(); const timer = setInterval(load, 60000); return () => clearInterval(timer) }, [load])

  const latest = runs[0]
  const counts = {
    passed: runs.filter(r => r.conclusion === 'success').length,
    failed: runs.filter(r => r.conclusion === 'failure').length,
    running: runs.filter(r => r.status !== 'completed').length
  }

  return (
    <div className="qmx-page">
      <header className="ut-header">
        <div className="ut-header-copy">
          <span className="ut-eyebrow"><ShieldCheck size={13} aria-hidden="true" /> Quality &amp; Reliability</span>
          <h2 className="ut-title qmx-title">Quality <span>monitor</span></h2>
          <p className="ut-subtitle">Automated checks for the APML Portal codebase and live website.</p>
        </div>
        <div className="ut-actions">
          <span className="ut-meta-pill">{updated ? 'Updated ' + updated.toLocaleTimeString('en-IN') : 'Auto-refresh · 60 sec'}</span>
          <button type="button" className="ut-btn ut-btn-primary" onClick={load} disabled={busy}>
            <RefreshCw size={15} className={busy ? 'ut-spin' : ''} aria-hidden="true" />
            {busy ? 'Checking…' : 'Refresh'}
          </button>
        </div>
      </header>

      {error && (
        <section className="ut-banner is-bad qmx-error">
          <AlertTriangle size={20} aria-hidden="true" />
          <div>
            <strong>Could not load audit results</strong>
            <p>{error}</p>
            <a href={GITHUB_ACTIONS} target="_blank" rel="noreferrer">Open GitHub Actions <ExternalLink size={13} aria-hidden="true" /></a>
          </div>
        </section>
      )}

      {!error && (
        <>
          <section className="qmx-summary">
            <article className="ut-card qmx-stat">
              <span>Latest audit</span>
              <strong className={latest ? statusTone(latest) : ''}>{latest ? statusLabel(latest) : busy ? 'Loading…' : 'No runs yet'}</strong>
              <small>{latest ? formatDate(latest.created_at) : 'Waiting for the first run'}</small>
            </article>
            <article className="ut-card qmx-stat">
              <span>Passed runs</span>
              <strong className="is-good">{counts.passed}</strong>
              <small>Successful workflow runs</small>
            </article>
            <article className="ut-card qmx-stat">
              <span>Failed runs</span>
              <strong className={counts.failed ? 'is-bad' : 'is-good'}>{counts.failed}</strong>
              <small>Runs needing attention</small>
            </article>
            <article className="ut-card qmx-stat">
              <span>In progress</span>
              <strong>{counts.running}</strong>
              <small>Queued or running</small>
            </article>
          </section>

          {latest && (
            <section className="ut-card qmx-panel">
              <div className="qmx-panel-head">
                <div>
                  <span className="ut-section-label">Most recent run</span>
                  <h3 className="ut-section-title">{latest.display_title || latest.name || 'APML Quality Monitor'}</h3>
                  <p className="qmx-panel-sub">Branch: <b>{latest.head_branch || '—'}</b> · Commit: <code>{(latest.head_sha || '').slice(0, 7) || '—'}</code></p>
                </div>
                <span className={`ut-badge ${statusTone(latest)}`}><StatusIcon run={latest} />{statusLabel(latest)}</span>
              </div>

              <div className="qmx-meta">
                <span>Started <b>{formatDate(latest.created_at)}</b></span>
                <span>Event <b>{latest.event || '—'}</b></span>
                <span>Run <b>#{latest.run_number}</b></span>
              </div>

              <div className="qmx-jobs">
                <h4>Check details</h4>
                {jobs.length
                  ? jobs.map(job => (
                    <div className="qmx-job" key={job.id}>
                      <span className={`qmx-job-dot ${jobTone(job)}`} />
                      <span className="qmx-job-name">{job.name}</span>
                      <b>{job.status === 'completed' ? (job.conclusion || 'Completed') : job.status}</b>
                    </div>
                  ))
                  : <p className="qmx-muted">{jobsError || 'Loading check details…'}</p>}
              </div>

              <a className="ut-btn ut-btn-primary qmx-primary-link" href={latest.html_url} target="_blank" rel="noreferrer">
                View full run &amp; download reports <ExternalLink size={14} aria-hidden="true" />
              </a>
            </section>
          )}

          <section className="ut-card qmx-panel">
            <div className="qmx-panel-head">
              <div>
                <span className="ut-section-label">History</span>
                <h3 className="ut-section-title">Recent audits</h3>
                <p className="qmx-panel-sub">Runs triggered by code updates, pull requests, or the weekly schedule.</p>
              </div>
              <a className="ut-btn" href={GITHUB_ACTIONS} target="_blank" rel="noreferrer">All runs <ExternalLink size={14} aria-hidden="true" /></a>
            </div>

            {runs.length ? (
              <div className="qmx-history">
                {runs.map(run => (
                  <a className="qmx-run" key={run.id} href={run.html_url} target="_blank" rel="noreferrer">
                    <span className={`qmx-run-icon ${statusTone(run)}`}><StatusIcon run={run} /></span>
                    <span className="qmx-run-copy">
                      <b>{run.display_title || run.name || 'Quality monitor'}</b>
                      <small>{formatDate(run.created_at)} · {run.event || '—'} · #{run.run_number}</small>
                    </span>
                    <span className={`ut-badge ${statusTone(run)}`}>{statusLabel(run)}</span>
                    <ExternalLink className="qmx-external" size={14} aria-hidden="true" />
                  </a>
                ))}
              </div>
            ) : !busy && !error ? (
              <p className="qmx-muted">No audit runs found yet. Once GitHub Actions runs, results will appear here.</p>
            ) : null}
          </section>
        </>
      )}

      <section className="ut-banner is-info">
        <Activity size={17} aria-hidden="true" />
        <p><b>What is checked?</b> React build, npm dependency vulnerabilities, important live-page links, and Lighthouse performance, accessibility, SEO, and best-practice scores. Open a run to see its logs and download available reports.</p>
      </section>

      <p className="ut-disclaimer">This page reads public GitHub Actions run information. It does not expose repository secrets or allow a new workflow to be triggered from the portal.</p>
    </div>
  )
}
