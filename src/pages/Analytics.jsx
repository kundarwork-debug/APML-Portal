import { lazy, memo, Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import {
  Activity,
  Download,
  Eye,
  FileDown,
  FileText,
  MapPin,
  Monitor,
  RefreshCw,
  Smartphone,
  Tablet,
  Users,
} from 'lucide-react'
import { getApmlDatabase } from '../lib/firebase'
import { usePortalAuth } from '../components/PortalAuthGate'
import { isApmlAdminEmail } from '../lib/firebaseAuth'
import './Analytics.css'

const ApexChart = lazy(() => import('react-apexcharts'))
const MemoApexChart = memo(function MemoApexChart(props) {
  return (
    <Suspense fallback={<div className="an-chart-skeleton" aria-label="Loading chart" />}>
      <ApexChart {...props} />
    </Suspense>
  )
})

const numberFormatter = new Intl.NumberFormat('en-IN')
const fmt = value => numberFormatter.format(Number(value) || 0)

const istDateKey = (date = new Date()) => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)
  const get = type => parts.find(part => part.type === type)?.value || ''
  return `${get('year')}-${get('month')}-${get('day')}`
}

const shiftDate = (key, amount) => {
  const date = new Date(`${key}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + amount)
  return date.toISOString().slice(0, 10)
}

const labelDate = key =>
  new Date(`${key}T12:00:00+05:30`).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  })

const shortDate = key =>
  new Date(`${key}T12:00:00+05:30`).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    timeZone: 'Asia/Kolkata',
  })

const fullHeatmapDate = key =>
  new Date(`${key}T12:00:00Z`).toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })

const RANGE_OPTIONS = [
  ['7', '7D', '7 days'],
  ['30', '30D', '30 days'],
  ['90', '90D', '3 months'],
  ['180', '6M', '6 months'],
  ['365', '1Y', '1 year'],
]

function useIsDarkTheme() {
  const read = () =>
    typeof document !== 'undefined' &&
    document.documentElement.getAttribute('data-theme') === 'dark'

  const [isDark, setIsDark] = useState(read)

  useEffect(() => {
    const root = document.documentElement
    const observer = new MutationObserver(() => setIsDark(read()))
    observer.observe(root, { attributes: true, attributeFilter: ['data-theme'] })
    return () => observer.disconnect()
  }, [])

  return isDark
}

function deviceIcon(label) {
  const lower = String(label || '').toLowerCase()
  if (lower.includes('mobile') || lower.includes('phone')) return Smartphone
  if (lower.includes('tablet') || lower.includes('ipad')) return Tablet
  return Monitor
}

export default function Analytics() {
  const portalAuth = usePortalAuth()
  const isAdmin = Boolean(portalAuth.user && portalAuth.user.emailVerified === true && isApmlAdminEmail(portalAuth.email))
  const isDark = useIsDarkTheme()
  const [range, setRange] = useState('30')
  const [records, setRecords] = useState({
    pdfDaily: {},
    mediaDaily: {},
    pdfLifetime: 0,
    mediaLifetime: 0,
    visitors: {},
  })
  const [presence, setPresence] = useState({ active: 0, total: 0 })
  const [visitorsLoading, setVisitorsLoading] = useState(true)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [visitorError, setVisitorError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const [hoveredDay, setHoveredDay] = useState(null)

  useEffect(() => {
    const previousTitle = document.title
    document.title = 'Analytics | APML Portal'
    return () => {
      document.title = previousTitle
    }
  }, [])

  useEffect(() => {
    // Wait until the secure Firebase custom-token session is established.
    // Starting RTDB listeners before auth finishes causes permission_denied,
    // and the listeners otherwise remain unauthenticated for the page lifetime.
    if (portalAuth.loading || !portalAuth.user) return

    let active = true
    let database
    let sessionsStarted = false
    let idleHandle = null
    let fallbackTimer = null
    let presenceTimer = null
    let presencePublishTimer = null
    const refs = []
    const paths = {
      pdfDaily: 'analytics/pdf_generation/daily',
      mediaDaily: 'analytics/media_downloads/daily',
      pdfLifetime: 'analytics/pdf_generation/lifetime',
      mediaLifetime: 'analytics/media_downloads/lifetime',
    }
    const pending = new Set(Object.keys(paths))

    const subscribeSessions = () => {
      if (!active || sessionsStarted || !database) return
      sessionsStarted = true
      const ref = database.ref('visitor_intelligence/sessions')
      const users = new Map()
      const publishPresence = () => {
        if (!active) return
        const now = Date.now()
        let activeCount = 0
        let totalCount = 0
        users.forEach(summary => {
          totalCount += summary.total
          summary.verifiedLastSeen.forEach(lastSeen => {
            if (lastSeen >= now - 90000) activeCount += 1
          })
        })
        setPresence(previous =>
          previous.active === activeCount && previous.total === totalCount
            ? previous
            : { active: activeCount, total: totalCount }
        )
      }
      const queuePresencePublish = () => {
        if (presencePublishTimer !== null) window.clearTimeout(presencePublishTimer)
        presencePublishTimer = window.setTimeout(publishPresence, 250)
      }
      const handleUser = snapshot => {
        if (!active || !snapshot.key) return
        const sessions = snapshot.val() || {}
        let total = 0
        const verifiedLastSeen = []
        Object.values(sessions).forEach(session => {
          if (!session || typeof session !== 'object') return
          total += 1
          if (
            session.online !== false &&
            session.trafficClass === 'likely_human' &&
            session.interactionVerified === true
          ) {
            const lastSeen = Number(session.lastSeen)
            if (Number.isFinite(lastSeen)) verifiedLastSeen.push(lastSeen)
          }
        })
        users.set(snapshot.key, { total, verifiedLastSeen })
        queuePresencePublish()
      }
      const removeUser = snapshot => {
        if (!active || !snapshot.key) return
        users.delete(snapshot.key)
        queuePresencePublish()
      }
      const handleError = () => {
        if (active) {
          setPresence({ active: 0, total: 0 })
          setVisitorError('Live visitor sessions are unavailable. PDF and download analytics are still available.')
        }
      }
      ref.on('child_added', handleUser, handleError)
      ref.on('child_changed', handleUser, handleError)
      ref.on('child_removed', removeUser, handleError)
      refs.push(
        [ref, 'child_added', handleUser],
        [ref, 'child_changed', handleUser],
        [ref, 'child_removed', removeUser]
      )
      presenceTimer = window.setInterval(publishPresence, 15000)
    }

    const subscribeVisitors = () => {
      if (!active || !database) return
      const visitorStartDate = shiftDate(istDateKey(), -364)
      const ref = database
        .ref('visitor_intelligence/daily')
        .orderByKey()
        .startAt(visitorStartDate)
      const handler = snapshot => {
        if (!active) return
        setRecords(previous => ({ ...previous, visitors: snapshot.val() || {} }))
        setVisitorsLoading(false)
      }
      ref.on('value', handler, () => {
        if (active) {
          setVisitorError('Visitor statistics are unavailable. PDF and download analytics are still available.')
          setVisitorsLoading(false)
        }
      })
      refs.push([ref, 'value', handler])
    }

    const scheduleDeferredReads = () => {
      const startDeferredReads = () => {
        subscribeVisitors()
        fallbackTimer = window.setTimeout(subscribeSessions, 1200)
      }
      if (typeof window.requestIdleCallback === 'function') {
        idleHandle = window.requestIdleCallback(startDeferredReads, { timeout: 1500 })
      } else {
        startDeferredReads()
      }
    }

    const finishInitialRead = key => {
      pending.delete(key)
      if (pending.size === 0) {
        setLoading(false)
        scheduleDeferredReads()
      }
    }

    const start = async () => {
      setLoading(true)
      setError('')
      setVisitorError('')
      try {
        database = await getApmlDatabase()
        if (!active) return
        Object.entries(paths).forEach(([key, path]) => {
          const ref = database.ref(path)
          const handler = snapshot => {
            if (!active) return
            setRecords(previous => ({
              ...previous,
              [key]: snapshot.val() || (key.endsWith('Lifetime') ? 0 : {}),
            }))
            finishInitialRead(key)
          }
          ref.on('value', handler, err => {
            if (active) {
              setError(err.message || 'Some analytics data could not be read. Check Firebase read rules.')
              finishInitialRead(key)
            }
          })
          refs.push([ref, 'value', handler])
        })
      } catch (err) {
        if (active) {
          setError(err.message || 'Could not connect to the Firebase database.')
          setLoading(false)
        }
      }
    }

    start()
    return () => {
      active = false
      if (idleHandle !== null) window.cancelIdleCallback?.(idleHandle)
      if (fallbackTimer !== null) window.clearTimeout(fallbackTimer)
      if (presenceTimer !== null) window.clearInterval(presenceTimer)
      if (presencePublishTimer !== null) window.clearTimeout(presencePublishTimer)
      refs.forEach(([ref, event, handler]) => ref.off(event, handler))
    }
  }, [refreshKey, portalAuth.loading, portalAuth.user])

  const endDate = istDateKey()
  const startDate = shiftDate(endDate, -(Number(range) - 1))

  const daily = useMemo(() => {
    const rows = []
    for (let i = 0; i < Number(range); i++) {
      const date = shiftDate(startDate, i)
      rows.push({
        date,
        pdf: Number(records.pdfDaily?.[date]) || 0,
        media: Number(records.mediaDaily?.[date]) || 0,
      })
    }
    return rows
  }, [records.pdfDaily, records.mediaDaily, startDate, range])

  const totals = useMemo(
    () =>
      daily.reduce(
        (sum, row) => ({ pdf: sum.pdf + row.pdf, media: sum.media + row.media }),
        { pdf: 0, media: 0 }
      ),
    [daily]
  )

  const visitorDaily = useMemo(
    () =>
      daily.map(row => {
        const entries = Object.values(records.visitors?.[row.date] || {})
        const visits = entries.reduce(
          (sum, detail) =>
            sum +
            (detail?.trafficClass === 'likely_human' && detail?.interactionVerified === true
              ? Number(detail.visits) || 0
              : 0),
          0
        )
        return { date: row.date, visits }
      }),
    [daily, records.visitors]
  )

  const visitorDailyTotal = useMemo(
    () => visitorDaily.reduce((sum, row) => sum + row.visits, 0),
    [visitorDaily]
  )

  const visitorPeak = useMemo(
    () =>
      visitorDaily.reduce((peak, row) => (row.visits > peak.visits ? row : peak), {
        date: '',
        visits: 0,
      }),
    [visitorDaily]
  )

  const visitorRows = useMemo(() => {
    const selected = Object.entries(records.visitors || {}).filter(
      ([date]) => date >= startDate && date <= endDate
    )
    const unique = new Set()
    const devices = {}
    const locations = {}
    const systems = {}
    let visits = 0
    let indiaVisits = 0

    selected.forEach(([, visitors]) =>
      Object.entries(visitors || {}).forEach(([visitorId, detail]) => {
        if (
          !detail ||
          typeof detail !== 'object' ||
          detail.trafficClass !== 'likely_human' ||
          detail.interactionVerified !== true
        ) {
          return
        }
        unique.add(visitorId)
        const count = Number(detail.visits) || 0
        visits += count
        const device = detail.device || 'Other'
        devices[device] = (devices[device] || 0) + count
        const os = detail.os || 'Other'
        systems[os] = (systems[os] || 0) + count
        const country = String(detail.country || '').trim().toLowerCase()
        if (country === 'india' || country === 'in' || country === 'ind') {
          indiaVisits += count
          const place =
            [detail.cityVerified ? detail.city : '', detail.region, detail.country]
              .filter(Boolean)
              .join(', ') || 'Unknown location'
          locations[place] = (locations[place] || 0) + count
        }
      })
    )

    return { visits, indiaVisits, unique: unique.size, devices, locations, systems, days: selected.length }
  }, [records.visitors, startDate, endDate])

  const activePresence = presence.active
  const presenceShare = presence.total ? Math.round((activePresence / presence.total) * 100) : 0
  const topLocations = useMemo(
    () => Object.entries(visitorRows.locations).sort((a, b) => b[1] - a[1]).slice(0, 8),
    [visitorRows.locations]
  )
  const topSystems = useMemo(
    () => Object.entries(visitorRows.systems).sort((a, b) => b[1] - a[1]).slice(0, 5),
    [visitorRows.systems]
  )
  const lifetimePdf = Number(records.pdfLifetime) || 0
  const lifetimeMedia = Number(records.mediaLifetime) || 0
  const combined = totals.pdf + totals.media
  const pdfShare = combined ? Math.round((totals.pdf / combined) * 100) : 0
  const mediaShare = combined ? 100 - pdfShare : 0
  const busiest = useMemo(
    () => [...daily].sort((a, b) => b.pdf + b.media - (a.pdf + a.media))[0],
    [daily]
  )

  // Resolved palette values so ApexCharts SVGs update crisply across theme toggles.
  const palette = useMemo(
    () =>
      isDark
        ? {
            ink: '#f4f4f5',
            muted: '#a1a1aa',
            surface: '#191b20',
            track: '#272a32',
            grid: '#2b2f38',
            pdf: '#e0525c',
            media: '#5b9bd5',
            visitors: '#2dd4bf',
            online: '#34d399',
            donut: ['#e0525c', '#5b9bd5', '#2dd4bf', '#d9a441'],
          }
        : {
            ink: '#18181b',
            muted: '#71717a',
            surface: '#ffffff',
            track: '#f0f0f2',
            grid: '#ececef',
            pdf: '#b91c1c',
            media: '#2563a6',
            visitors: '#0d9488',
            online: '#16a34a',
            donut: ['#b91c1c', '#2563a6', '#0d9488', '#c2821c'],
          },
    [isDark]
  )

  const chartOptions = useMemo(
    () => ({
      chart: {
        type: 'area',
        toolbar: { show: false },
        zoom: { enabled: false },
        fontFamily: 'DM Sans, sans-serif',
        foreColor: palette.muted,
        animations: { enabled: false },
        background: 'transparent',
      },
      colors: [palette.pdf, palette.media],
      dataLabels: { enabled: false },
      stroke: { curve: 'smooth', width: 2.5, lineCap: 'round' },
      fill: {
        type: 'gradient',
        gradient: { opacityFrom: isDark ? 0.28 : 0.18, opacityTo: 0.01, stops: [0, 95, 100] },
      },
      markers: { size: daily.length > 45 ? 0 : 3, strokeWidth: 0, hover: { size: 5 } },
      legend: { show: false },
      grid: { borderColor: palette.grid, strokeDashArray: 4, padding: { left: 4, right: 8, top: 4 } },
      xaxis: {
        categories: daily.map(row => shortDate(row.date)),
        tickAmount: Math.min(8, daily.length),
        axisBorder: { show: false },
        axisTicks: { show: false },
        labels: {
          rotate: 0,
          hideOverlappingLabels: true,
          style: { fontSize: '11px', colors: palette.muted },
        },
      },
      yaxis: {
        min: 0,
        forceNiceScale: true,
        decimalsInFloat: 0,
        labels: {
          formatter: value => fmt(Math.round(value)),
          style: { fontSize: '11px', colors: palette.muted },
        },
      },
      tooltip: {
        theme: isDark ? 'dark' : 'light',
        shared: true,
        intersect: false,
        x: { formatter: (_, opts) => (daily[opts.dataPointIndex] ? labelDate(daily[opts.dataPointIndex].date) : '') },
        y: { formatter: fmt },
      },
      responsive: [{ breakpoint: 650, options: { xaxis: { tickAmount: 4 } } }],
    }),
    [daily, isDark, palette]
  )

  const chartSeries = useMemo(
    () => [
      { name: 'PDFs generated', data: daily.map(row => row.pdf) },
      { name: 'Drive / Gallery downloads', data: daily.map(row => row.media) },
    ],
    [daily]
  )

  const visitorChartOptions = useMemo(
    () => ({
      chart: {
        type: 'bar',
        toolbar: { show: false },
        zoom: { enabled: false },
        fontFamily: 'DM Sans, sans-serif',
        foreColor: palette.muted,
        animations: { enabled: false },
        background: 'transparent',
      },
      colors: [palette.visitors],
      plotOptions: {
        bar: {
          borderRadius: daily.length > 90 ? 2 : 5,
          borderRadiusApplication: 'end',
          columnWidth: daily.length > 90 ? '70%' : '46%',
        },
      },
      dataLabels: { enabled: false },
      stroke: { show: false },
      grid: { borderColor: palette.grid, strokeDashArray: 4, padding: { left: 4, right: 8, top: 4 } },
      xaxis: {
        categories: visitorDaily.map(row => shortDate(row.date)),
        tickAmount: Math.min(8, visitorDaily.length),
        axisBorder: { show: false },
        axisTicks: { show: false },
        labels: {
          rotate: 0,
          hideOverlappingLabels: true,
          style: { fontSize: '11px', colors: palette.muted },
        },
      },
      yaxis: {
        min: 0,
        forceNiceScale: true,
        decimalsInFloat: 0,
        labels: {
          formatter: value => fmt(Math.round(value)),
          style: { fontSize: '11px', colors: palette.muted },
        },
      },
      tooltip: {
        theme: isDark ? 'dark' : 'light',
        shared: false,
        intersect: false,
        x: {
          formatter: (_, opts) =>
            visitorDaily[opts.dataPointIndex] ? labelDate(visitorDaily[opts.dataPointIndex].date) : '',
        },
        y: { formatter: fmt },
      },
      responsive: [{ breakpoint: 650, options: { xaxis: { tickAmount: 4 } } }],
    }),
    [daily.length, isDark, palette, visitorDaily]
  )

  const visitorChartSeries = useMemo(
    () => [{ name: 'Likely-human visits', data: visitorDaily.map(row => row.visits) }],
    [visitorDaily]
  )

  const deviceLabels = useMemo(() => Object.keys(visitorRows.devices), [visitorRows.devices])
  const deviceSeries = useMemo(
    () => deviceLabels.map(label => visitorRows.devices[label]),
    [deviceLabels, visitorRows.devices]
  )

  const deviceChartOptions = useMemo(
    () => ({
      chart: {
        type: 'donut',
        fontFamily: 'DM Sans, sans-serif',
        foreColor: palette.muted,
        background: 'transparent',
        animations: { enabled: false },
      },
      labels: deviceLabels,
      colors: palette.donut,
      legend: {
        position: 'bottom',
        fontSize: '12px',
        markers: { size: 7, shape: 'circle' },
        labels: { colors: palette.ink },
      },
      dataLabels: { enabled: false },
      stroke: { width: 3, colors: [palette.surface] },
      plotOptions: {
        pie: {
          donut: {
            size: '72%',
            labels: {
              show: true,
              name: { show: true, fontSize: '11px', color: palette.muted },
              value: {
                show: true,
                fontSize: '22px',
                fontWeight: 800,
                color: palette.ink,
                formatter: fmt,
              },
              total: {
                show: true,
                label: 'Visits',
                color: palette.muted,
                formatter: w => fmt(w.globals.seriesTotals.reduce((sum, value) => sum + value, 0)),
              },
            },
          },
        },
      },
      tooltip: { theme: isDark ? 'dark' : 'light', y: { formatter: fmt } },
    }),
    [deviceLabels, isDark, palette]
  )

  const heatmapDays = useMemo(() => {
    const today = istDateKey()
    const first = shiftDate(today, -364)
    const days = Array.from({ length: 365 }, (_, offset) => {
      const date = shiftDate(first, offset)
      const pdf = Number(records.pdfDaily?.[date]) || 0
      const media = Number(records.mediaDaily?.[date]) || 0
      return { date, pdf, media, total: pdf + media }
    })
    const maxActivity = Math.max(0, ...days.map(day => day.total))
    const totalPdf = days.reduce((sum, day) => sum + day.pdf, 0)
    const totalMedia = days.reduce((sum, day) => sum + day.media, 0)
    const leading = new Date(`${first}T00:00:00Z`).getUTCDay()
    const cells = [...Array(leading).fill(null), ...days]
    while (cells.length % 7) cells.push(null)
    const weeks = Array.from({ length: cells.length / 7 }, (_, week) =>
      cells.slice(week * 7, week * 7 + 7)
    )
    return { days, weeks, first, today, maxActivity, totalPdf, totalMedia }
  }, [records.pdfDaily, records.mediaDaily])

  const sparkBase = useMemo(
    () => ({
      chart: {
        type: 'area',
        sparkline: { enabled: true },
        animations: { enabled: false },
        background: 'transparent',
      },
      stroke: { curve: 'smooth', width: 2.2, lineCap: 'round' },
      fill: { type: 'gradient', gradient: { opacityFrom: 0.28, opacityTo: 0.01, stops: [0, 100] } },
      dataLabels: { enabled: false },
      markers: { size: 0 },
      tooltip: { enabled: false },
      xaxis: { labels: { show: false }, axisBorder: { show: false }, axisTicks: { show: false } },
      yaxis: { min: 0, show: false, labels: { show: false } },
      grid: { show: false },
    }),
    []
  )

  const onlineGaugeOptions = useMemo(
    () => ({
      chart: {
        type: 'radialBar',
        sparkline: { enabled: true },
        animations: { enabled: false },
        background: 'transparent',
      },
      colors: [palette.online],
      plotOptions: {
        radialBar: {
          startAngle: -115,
          endAngle: 115,
          hollow: { size: '64%' },
          track: { background: palette.track, strokeWidth: '100%', margin: 0 },
          dataLabels: {
            name: { show: false },
            value: {
              show: true,
              offsetY: 5,
              fontSize: '12px',
              fontWeight: 700,
              color: palette.ink,
              formatter: value => `${Math.round(value)}%`,
            },
          },
        },
      },
      stroke: { lineCap: 'round' },
    }),
    [palette]
  )

  const onlineGaugeSeries = useMemo(() => [presenceShare], [presenceShare])
  const pdfSparkOptions = useMemo(() => ({ ...sparkBase, colors: [palette.pdf] }), [palette.pdf, sparkBase])
  const mediaSparkOptions = useMemo(() => ({ ...sparkBase, colors: [palette.media] }), [palette.media, sparkBase])
  const visitorSparkOptions = useMemo(
    () => ({ ...sparkBase, colors: [palette.visitors] }),
    [palette.visitors, sparkBase]
  )

  const pdfSparkSeries = useMemo(
    () => [{ name: 'PDFs', data: daily.slice(-14).map(row => row.pdf) }],
    [daily]
  )
  const mediaSparkSeries = useMemo(
    () => [{ name: 'Downloads', data: daily.slice(-14).map(row => row.media) }],
    [daily]
  )
  const visitorSparkSeries = useMemo(
    () => [{ name: 'Visits', data: visitorDaily.slice(-14).map(row => row.visits) }],
    [visitorDaily]
  )

  const rankingMax = values => Math.max(1, ...values.map(([, count]) => Number(count) || 0))

  const exportCsv = useCallback(() => {
    const lines = [
      ['Date', 'PDF generated', 'Drive/Gallery downloads', 'Total'],
      ...[...daily].reverse().map(row => [row.date, row.pdf, row.media, row.pdf + row.media]),
    ]
    const csv = lines
      .map(row => row.map(value => `"${String(value).replaceAll('"', '""')}"`).join(','))
      .join('\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `apml-analytics-${startDate}-to-${endDate}.csv`
    anchor.click()
    URL.revokeObjectURL(url)
  }, [daily, startDate, endDate])

  if (portalAuth.loading) {
    return (
      <article className="an-page">
        <div className="an-empty" role="status">Checking administrator access…</div>
      </article>
    )
  }

  if (!isAdmin) {
    return (
      <article className="an-page">
        <section className="an-panel" style={{ padding: 24 }}>
          <h2>Administrator access required</h2>
          <p>Analytics contains visitor and usage details and is available only to APML Portal administrators.</p>
        </section>
      </article>
    )
  }

  return (
    <article className="an-page">
      <header className="an-header">
        <div className="an-header-copy">
          <p className="an-eyebrow">
            <Activity size={13} aria-hidden="true" /> Portal intelligence
          </p>
          <h1 className="an-title">
            Portal <span>activity.</span>
          </h1>
          <p className="an-subtitle">
            Real-time online presence, document exports, Drive/Gallery downloads, and
            likely-human visitor trends synced with Firebase.
          </p>
        </div>

        <div className="an-header-actions">
          <button
            type="button"
            className="an-btn"
            onClick={exportCsv}
            id="analytics-export-csv"
          >
            <FileDown size={15} aria-hidden="true" /> Export CSV
          </button>
          <button
            type="button"
            className="an-btn an-btn-primary"
            onClick={() => setRefreshKey(key => key + 1)}
            disabled={loading}
            id="analytics-refresh"
          >
            <RefreshCw size={15} className={loading ? 'an-spin' : undefined} aria-hidden="true" />
            Refresh
          </button>
        </div>
      </header>

      <div className="an-toolbar" role="region" aria-label="Analytics date range">
        <div className="an-range-tabs" role="tablist" aria-label="Select date range">
          {RANGE_OPTIONS.map(([value, shortLabel, ariaLabel]) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={range === value}
              aria-label={ariaLabel}
              className={range === value ? 'is-active' : undefined}
              onClick={() => setRange(value)}
            >
              {shortLabel}
            </button>
          ))}
        </div>
        <span className="an-period">
          {labelDate(startDate)} – {labelDate(endDate)} · IST
        </span>
      </div>

      {error && (
        <div className="an-error" role="alert">
          {error}
        </div>
      )}
      {visitorError && (
        <div className="an-error" role="status">
          {visitorError}
        </div>
      )}

      <section className="an-kpis" aria-label="Key metrics">
        <div className="an-kpi an-kpi-online">
          <div className="an-kpi-head">
            <span className="an-kpi-icon is-online" aria-hidden="true">
              <Users size={16} />
            </span>
            <span className="an-kpi-label">People online</span>
            <span className="an-live-dot" aria-label="Live" />
          </div>
          <div className="an-kpi-gauge-row">
            {loading ? (
              <span className="an-skeleton-num" />
            ) : (
              <strong>{fmt(activePresence)}</strong>
            )}
            <div className="an-online-gauge">
              <MemoApexChart
                key={isDark ? 'dark' : 'light'}
                options={onlineGaugeOptions}
                series={onlineGaugeSeries}
                type="radialBar"
                height={72}
              />
            </div>
          </div>
          <p className="an-kpi-meta">
            {presenceShare}% of tracked sessions active · last 90 seconds
          </p>
        </div>

        <div className="an-kpi">
          <div className="an-kpi-head">
            <span className="an-kpi-icon is-pdf" aria-hidden="true">
              <FileText size={16} />
            </span>
            <span className="an-kpi-label">PDFs generated</span>
          </div>
          {loading ? <span className="an-skeleton-num" /> : <strong>{fmt(totals.pdf)}</strong>}
          <div className="an-sparkline">
            <MemoApexChart
              key={isDark ? 'dark' : 'light'}
              options={pdfSparkOptions}
              series={pdfSparkSeries}
              type="area"
              height={40}
            />
          </div>
          <p className="an-kpi-meta">{fmt(lifetimePdf)} lifetime generated</p>
        </div>

        <div className="an-kpi">
          <div className="an-kpi-head">
            <span className="an-kpi-icon is-media" aria-hidden="true">
              <Download size={16} />
            </span>
            <span className="an-kpi-label">Drive / Gallery downloads</span>
          </div>
          {loading ? <span className="an-skeleton-num" /> : <strong>{fmt(totals.media)}</strong>}
          <div className="an-sparkline">
            <MemoApexChart
              key={isDark ? 'dark' : 'light'}
              options={mediaSparkOptions}
              series={mediaSparkSeries}
              type="area"
              height={40}
            />
          </div>
          <p className="an-kpi-meta">{fmt(lifetimeMedia)} lifetime downloads</p>
        </div>

        <div className="an-kpi">
          <div className="an-kpi-head">
            <span className="an-kpi-icon is-visitors" aria-hidden="true">
              <Eye size={16} />
            </span>
            <span className="an-kpi-label">Visitor visits</span>
          </div>
          {visitorsLoading ? (
            <span className="an-skeleton-num" />
          ) : (
            <strong>{fmt(visitorRows.visits)}</strong>
          )}
          <div className="an-sparkline">
            <MemoApexChart
              key={isDark ? 'dark' : 'light'}
              options={visitorSparkOptions}
              series={visitorSparkSeries}
              type="area"
              height={40}
            />
          </div>
          <p className="an-kpi-meta">
            {visitorsLoading
              ? 'Loading visitor statistics…'
              : `Likely-human · ${fmt(visitorRows.unique)} unique browsers`}
          </p>
        </div>
      </section>

      <section className="an-grid" aria-label="Activity charts and summary">
        <div className="an-panel an-col-8">
          <div className="an-panel-head">
            <div>
              <h2>Portal activity</h2>
              <p>Daily PDF generation and Drive / Gallery downloads</p>
            </div>
            <div className="an-legend" aria-label="Series totals">
              <span className="an-legend-item">
                <i className="is-pdf" /> PDFs <strong>{fmt(totals.pdf)}</strong>
              </span>
              <span className="an-legend-item">
                <i className="is-media" /> Downloads <strong>{fmt(totals.media)}</strong>
              </span>
            </div>
          </div>
          <div className="an-chart-wrap">
            {loading ? (
              <div className="an-chart-skeleton" />
            ) : daily.length ? (
              <MemoApexChart
                key={isDark ? 'dark' : 'light'}
                options={chartOptions}
                series={chartSeries}
                type="area"
                height="100%"
              />
            ) : (
              <div className="an-empty">No activity recorded in this period.</div>
            )}
          </div>
        </div>

        <aside className="an-panel an-col-4 an-summary">
          <div className="an-panel-head">
            <div>
              <h2>Period summary</h2>
              <p>Selected {RANGE_OPTIONS.find(([v]) => v === range)?.[2]} window</p>
            </div>
            <span className="an-badge-live">
              <i /> Live
            </span>
          </div>

          <div className="an-split">
            <div className="an-split-labels">
              <span>PDFs {pdfShare}%</span>
              <span>Downloads {mediaShare}%</span>
            </div>
            <div className="an-split-bar" aria-label={`PDF ${pdfShare}%, Downloads ${mediaShare}%`}>
              <span className="is-pdf" style={{ width: `${pdfShare}%` }} />
              <span className="is-media" style={{ width: `${mediaShare}%` }} />
            </div>
          </div>

          <dl className="an-summary-list">
            <div>
              <dt>Total tracked actions</dt>
              <dd>{fmt(combined)}</dd>
            </div>
            <div>
              <dt>Average per day</dt>
              <dd>{fmt(Math.round(combined / Math.max(1, daily.length)))}</dd>
            </div>
            <div>
              <dt>Visitor-days recorded</dt>
              <dd>{visitorsLoading ? '—' : fmt(visitorRows.days)}</dd>
            </div>
            <div>
              <dt>Busiest activity date</dt>
              <dd>{busiest && busiest.pdf + busiest.media ? shortDate(busiest.date) : '—'}</dd>
            </div>
          </dl>

          <p className="an-note">
            Generated PDFs are tracked separately from Drive / Gallery downloads unless a file is
            downloaded from there again.
          </p>
        </aside>

        <div className="an-panel an-col-12">
          <div className="an-panel-head">
            <div>
              <h2>Daily visitors</h2>
              <p>Engaged, likely-human visits · India Standard Time</p>
            </div>
            <span className="an-chip">{fmt(visitorDailyTotal)} visits</span>
          </div>
          <div className="an-chart-wrap an-chart-bar">
            {visitorsLoading ? (
              <div className="an-chart-skeleton" />
            ) : (
              <MemoApexChart
                key={isDark ? 'dark' : 'light'}
                options={visitorChartOptions}
                series={visitorChartSeries}
                type="bar"
                height="100%"
              />
            )}
          </div>
          <div className="an-bar-footer">
            <span>
              Daily average{' '}
              <strong>{fmt(Math.round(visitorDailyTotal / Math.max(1, visitorDaily.length)))}</strong>
            </span>
            <span>
              Peak day{' '}
              <strong>
                {visitorPeak.visits
                  ? `${labelDate(visitorPeak.date)} · ${fmt(visitorPeak.visits)}`
                  : '—'}
              </strong>
            </span>
          </div>
        </div>

        <div className="an-panel an-col-12">
          <div className="an-panel-head">
            <div>
              <h2>365-day activity heatmap</h2>
              <p>Combined PDF generation and Drive / Gallery downloads per day</p>
            </div>
            <span className="an-heatmap-readout" aria-live="polite">
              {hoveredDay
                ? `${fullHeatmapDate(hoveredDay.date)} · ${fmt(hoveredDay.pdf)} PDF · ${fmt(hoveredDay.media)} downloads`
                : 'Hover or focus a day for details'}
            </span>
          </div>

          <div className="an-heatmap-scroll">
            <div className="an-heatmap-calendar">
              <div className="an-heatmap-weekdays" aria-hidden="true">
                <span>Sun</span>
                <span>Mon</span>
                <span>Tue</span>
                <span>Wed</span>
                <span>Thu</span>
                <span>Fri</span>
                <span>Sat</span>
              </div>
              <div className="an-heatmap-months" aria-hidden="true">
                {heatmapDays.weeks.map((week, index) => {
                  const day = week.find(Boolean)
                  const prior = index ? heatmapDays.weeks[index - 1].find(Boolean) : null
                  const month = day ? new Date(`${day.date}T12:00:00Z`).getUTCMonth() : -1
                  const priorMonth = prior ? new Date(`${prior.date}T12:00:00Z`).getUTCMonth() : -2
                  return (
                    <span key={index}>
                      {day && (index === 0 || month !== priorMonth)
                        ? new Date(`${day.date}T12:00:00Z`).toLocaleDateString('en-US', {
                            month: 'short',
                            timeZone: 'UTC',
                          })
                        : ''}
                    </span>
                  )
                })}
              </div>
              <div className="an-heatmap-grid">
                {heatmapDays.weeks.map((week, weekIndex) => (
                  <div className="an-heatmap-week" key={weekIndex}>
                    {week.map((day, dayIndex) => {
                      if (!day) return <span key={`blank-${dayIndex}`} className="an-cell is-empty" />
                      const ratio = day.total / Math.max(1, heatmapDays.maxActivity)
                      const level =
                        day.total === 0
                          ? 0
                          : ratio <= 0.25
                            ? 1
                            : ratio <= 0.5
                              ? 2
                              : ratio <= 0.75
                                ? 3
                                : 4
                      const label = `${fullHeatmapDate(day.date)}: ${fmt(day.pdf)} PDFs generated, ${fmt(day.media)} media downloads, ${fmt(day.total)} total`
                      return (
                        <button
                          key={day.date}
                          type="button"
                          className={`an-cell level-${level}`}
                          aria-label={label}
                          title={label}
                          onMouseEnter={() => setHoveredDay(day)}
                          onMouseLeave={() => setHoveredDay(current => (current?.date === day.date ? null : current))}
                          onFocus={() => setHoveredDay(day)}
                          onBlur={() => setHoveredDay(current => (current?.date === day.date ? null : current))}
                        />
                      )
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="an-heatmap-foot">
            <span>
              {labelDate(heatmapDays.first)} – {labelDate(heatmapDays.today)} ·{' '}
              <strong>{fmt(heatmapDays.totalPdf)}</strong> PDFs ·{' '}
              <strong>{fmt(heatmapDays.totalMedia)}</strong> downloads
            </span>
            <div className="an-heatmap-legend" aria-label="Activity intensity legend">
              <span>Less</span>
              <i className="level-0" />
              <i className="level-1" />
              <i className="level-2" />
              <i className="level-3" />
              <i className="level-4" />
              <span>More</span>
            </div>
          </div>
        </div>

        <div className="an-panel an-col-6">
          <div className="an-panel-head">
            <div>
              <h2>Devices &amp; platforms</h2>
              <p>Breakdown by recorded likely-human visits</p>
            </div>
          </div>
          {visitorsLoading ? (
            <div className="an-empty">Loading visitor device data…</div>
          ) : deviceSeries.length ? (
            <div className="an-devices-layout">
              <div className="an-donut-wrap">
                <MemoApexChart
                  key={isDark ? 'dark' : 'light'}
                  options={deviceChartOptions}
                  series={deviceSeries}
                  type="donut"
                  height={260}
                />
              </div>
              {topSystems.length > 0 && (
                <div className="an-os-list">
                  <p className="an-subhead">Operating systems</p>
                  {topSystems.map(([os, count]) => {
                    const share = visitorRows.visits
                      ? Math.round((count / visitorRows.visits) * 100)
                      : 0
                    const Icon = deviceIcon(os)
                    return (
                      <div className="an-os-row" key={os}>
                        <span className="an-os-name">
                          <Icon size={14} aria-hidden="true" /> {os}
                        </span>
                        <span className="an-os-val">
                          <strong>{fmt(count)}</strong> <small>{share}%</small>
                        </span>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          ) : (
            <div className="an-empty">Device breakdown will appear as visitor records arrive.</div>
          )}
        </div>

        <div className="an-panel an-col-6">
          <div className="an-panel-head">
            <div>
              <h2>Visitor locations</h2>
              <p>Approximate regions · India traffic only</p>
            </div>
            {visitorRows.indiaVisits > 0 && (
              <span className="an-chip">{fmt(visitorRows.indiaVisits)} visits</span>
            )}
          </div>
          {visitorsLoading ? (
            <div className="an-empty">Loading visitor location data…</div>
          ) : topLocations.length ? (
            <ol className="an-rank-list">
              {topLocations.map(([place, count], index) => {
                const widthPct = (count / rankingMax(topLocations)) * 100
                const share = visitorRows.indiaVisits
                  ? Math.round((count / visitorRows.indiaVisits) * 100)
                  : 0
                return (
                  <li className="an-rank-item" key={place}>
                    <div className="an-rank-meta">
                      <span className="an-rank-place">
                        <span className="an-rank-num">{String(index + 1).padStart(2, '0')}</span>
                        <MapPin size={13} aria-hidden="true" />
                        <span className="an-rank-text">{place}</span>
                      </span>
                      <span className="an-rank-val">
                        <strong>{fmt(count)}</strong>
                        <small>{share}%</small>
                      </span>
                    </div>
                    <div className="an-rank-track">
                      <i style={{ width: `${widthPct}%` }} />
                    </div>
                  </li>
                )
              })}
            </ol>
          ) : (
            <div className="an-empty">Location details will appear as visitor records arrive.</div>
          )}
        </div>
      </section>

      <footer className="an-footer-note">
        Source: Firebase Realtime Database (<strong>portalapml</strong>). Likely-human totals
        require visible engagement; bot detection is heuristic and cannot guarantee that every
        session is human.
      </footer>
    </article>
  )
}
