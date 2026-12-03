import { useEffect, useState, useCallback, useMemo } from 'react'
import { fetchTeacherDashboard } from '../services/hasilApi'

function parseScores(value) {
  if (Array.isArray(value)) return value
  try {
    return JSON.parse(value || '[]')
  } catch {
    return []
  }
}

function getComponentGrades(result) {
  const scores = parseScores(result.skorAnalitik)
  const pg = scores.filter((item) => /^Soal\s+\d+/i.test(item.aspek || ''))
  const essay = scores.filter((item) => !/^Soal\s+\d+/i.test(item.aspek || ''))
  const percentage = (items, defaultMax) => {
    if (!items.length) return null
    const score = items.reduce((sum, item) => sum + (Number(item.skor) || 0), 0)
    const max = items.reduce((sum, item) => sum + (Number(item.skorMaks) || defaultMax), 0)
    return max ? (score / max) * 100 : null
  }
  return { pg: percentage(pg, 1), essay: percentage(essay, 4) }
}

function buildOverview(records) {
  const studentSubjects = new Map()
  for (const record of records) {
    const key = [record.nis, record.kelas, record.mapel].join('|')
    if (!studentSubjects.has(key)) studentSubjects.set(key, { mapel: record.mapel || 'Lainnya', pg: [], essay: [], total: [] })
    const group = studentSubjects.get(key)
    const scores = getComponentGrades(record)
    if (scores.pg !== null) group.pg.push(scores.pg)
    if (scores.essay !== null) group.essay.push(scores.essay)
    if (scores.pg === null && scores.essay === null && Number(record.totalMaks) > 0) {
      group.total.push((Number(record.totalSkor || 0) / Number(record.totalMaks)) * 100)
    }
  }

  const subjectGrades = new Map()
  for (const group of studentSubjects.values()) {
    const pg = group.pg.length ? group.pg.reduce((sum, value) => sum + value, 0) / group.pg.length : null
    const essay = group.essay.length ? group.essay.reduce((sum, value) => sum + value, 0) / group.essay.length : null
    const parts = [pg, essay].filter((value) => value !== null)
    const final = parts.length
      ? parts.reduce((sum, value) => sum + value, 0) / parts.length
      : group.total.length ? group.total.reduce((sum, value) => sum + value, 0) / group.total.length : null
    if (final === null) continue
    if (!subjectGrades.has(group.mapel)) subjectGrades.set(group.mapel, [])
    subjectGrades.get(group.mapel).push(final)
  }

  return [...subjectGrades.entries()]
    .map(([mapel, grades]) => ({ mapel, average: Math.round(grades.reduce((sum, value) => sum + value, 0) / grades.length), assessed: grades.length }))
    .sort((a, b) => b.average - a.average)
}

function formatDate(value) {
  if (!value) return 'Tanggal tidak tersedia'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 'Tanggal tidak tersedia' : date.toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })
}

function Metric({ label, value, detail, tone = 'blue' }) {
  const tones = {
    blue: 'border-l-blue-600',
    green: 'border-l-emerald-600',
    amber: 'border-l-amber-500',
    ink: 'border-l-slate-700',
  }
  return (
    <div className={`min-w-0 border-l-2 ${tones[tone]} py-1 pl-3 sm:pl-4`}>
      <p className="text-[11px] font-medium text-text-muted sm:text-xs">{label}</p>
      <p className="mt-1 text-xl font-semibold tabular-nums text-text sm:text-2xl">{value}</p>
      <p className="mt-1 text-[11px] text-text-muted sm:text-xs">{detail}</p>
    </div>
  )
}

const SELECT_CLASS = 'min-h-11 w-full rounded-lg border border-border bg-white px-3 py-2 text-sm text-text focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary/20 sm:w-auto sm:min-w-44'

export default function TeacherDashboard({ user, onNavigate }) {
  const [data, setData] = useState({ siswa: [], kelas: [], mapel: [], hasil: [], belumDinilai: {} })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [currentRoute, setCurrentRoute] = useState('')
  const [selectedKelas, setSelectedKelas] = useState('')
  const [selectedMapel, setSelectedMapel] = useState('')

  const loadDashboard = useCallback(async () => {
    try {
      const dashboardData = await fetchTeacherDashboard()
      if (!dashboardData) return
      setError('')
      setData({
        siswa: dashboardData.siswa || [],
        kelas: dashboardData.kelas || [],
        mapel: dashboardData.mapel || [],
        hasil: dashboardData.hasil || [],
        belumDinilai: dashboardData.belumDinilai || {},
      })
    } catch (err) {
      setError(err.message || 'Ringkasan dashboard gagal dimuat.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    fetchTeacherDashboard()
      .then((dashboardData) => {
        if (!active || !dashboardData) return
        setError('')
        setData({
          siswa: dashboardData.siswa || [],
          kelas: dashboardData.kelas || [],
          mapel: dashboardData.mapel || [],
          hasil: dashboardData.hasil || [],
          belumDinilai: dashboardData.belumDinilai || {},
        })
      })
      .catch((err) => {
        if (active) setError(err.message || 'Ringkasan dashboard gagal dimuat.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [])

  const handleRefresh = () => {
    setLoading(true)
    setError('')
    loadDashboard()
  }

  const getMapelForKelas = useCallback((kelas) => {
    if (!kelas) return data.mapel
    const available = new Set()
    for (const record of data.hasil) {
      if (record.kelas === kelas && record.mapel) available.add(record.mapel)
    }
    for (const [mapel, kelasMap] of Object.entries(data.belumDinilai || {})) {
      if (kelasMap && kelasMap[kelas]) available.add(mapel)
    }
    return [...available].sort()
  }, [data])

  const mapelForKelas = useMemo(() => getMapelForKelas(selectedKelas), [getMapelForKelas, selectedKelas])

  const displayedBelumDinilai = useMemo(() => {
    const raw = data.belumDinilai || {}
    if (!selectedKelas && !selectedMapel) return raw

    const filtered = {}
    for (const [mapel, kelasMap] of Object.entries(raw)) {
      if (selectedMapel && mapel !== selectedMapel) continue
      const filteredKelas = {}
      for (const [kelas, nisList] of Object.entries(kelasMap || {})) {
        if (selectedKelas && kelas !== selectedKelas) continue
        filteredKelas[kelas] = nisList
      }
      filtered[mapel] = filteredKelas
    }
    return filtered
  }, [data.belumDinilai, selectedKelas, selectedMapel])

  const handleKelasFilterChange = (value) => {
    setSelectedKelas(value)
    if (selectedMapel && !getMapelForKelas(value).includes(selectedMapel)) {
      setSelectedMapel('')
    }
  }

  const overview = buildOverview(data.hasil)
  const finalAverage = overview.length
    ? Math.round(overview.reduce((sum, subject) => sum + subject.average, 0) / overview.length)
    : null
  const latest = data.hasil.slice(0, 6)
  const hasFilter = Boolean(selectedKelas || selectedMapel)

  const quickActions = [
    { label: 'Data siswa', meta: `${data.siswa.length} siswa`, nav: 'siswa', tone: 'text-blue-700' },
    { label: 'Siswa belum dinilai', meta: 'Cek siswa tanpa nilai', nav: 'belum-dinilai', tone: 'text-red-700' },
    { label: 'Manajemen kunci', meta: 'Rubrik, soal & kunci PG', nav: 'rubrik', tone: 'text-emerald-700' },
    { label: 'Kelas', meta: `${data.kelas.length} kelas`, nav: 'kelas', tone: 'text-amber-700' },
    { label: 'Mata pelajaran', meta: `${data.mapel.length} mapel`, nav: 'mapel', tone: 'text-slate-700' },
    { label: 'Rekap nilai', meta: 'Nilai akhir & analisis', nav: 'nilai', tone: 'text-primary' },
  ]

  return (
    <div className="mx-auto max-w-7xl space-y-6 sm:space-y-8">
      <section className="relative overflow-hidden rounded-lg bg-slate-900 px-4 py-5 text-white sm:px-8 sm:py-9">
        <div className="relative z-10 flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between sm:gap-6">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase text-emerald-300 sm:text-xs">Ruang kerja guru</p>
            <h2 className="mt-2 text-xl font-semibold sm:text-2xl">Selamat datang, {user?.name?.split(' ')[0] || 'Guru'}</h2>
            <p className="mt-2 max-w-xl text-sm text-slate-300">Pantau penilaian kelas dan lanjutkan pekerjaan yang perlu ditinjau.</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('upload')}
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-md bg-emerald-400 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-emerald-300 sm:w-auto"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 5v14m7-7H5" /></svg>
            Penilaian baru
          </button>
        </div>
        <div className="pointer-events-none absolute -right-10 -top-20 h-64 w-64 rounded-full border border-white/10" />
        <div className="pointer-events-none absolute -right-2 -top-12 h-48 w-48 rounded-full border border-emerald-300/20" />
      </section>

      {error && (
        <div role="alert" className="flex flex-col gap-2 rounded-md border border-danger/30 bg-danger-light px-4 py-3 text-sm text-danger sm:flex-row sm:items-center sm:justify-between">
          <span className="min-w-0 break-words">{error}</span>
          <button
            type="button"
            onClick={handleRefresh}
            className="min-h-11 shrink-0 self-start rounded-md px-3 font-semibold underline hover:text-danger/80 sm:self-auto"
          >
            Coba lagi
          </button>
        </div>
      )}

      <section aria-label="Ringkasan data" className="grid grid-cols-2 gap-x-4 gap-y-5 border-y border-border py-4 sm:grid-cols-4 sm:gap-0 sm:py-5">
        <Metric label="Siswa terdaftar" value={loading ? '—' : data.siswa.length} detail={`${data.kelas.length} kelas`} tone="blue" />
        <Metric label="Mata pelajaran" value={loading ? '—' : data.mapel.length} detail="Tersedia untuk dinilai" tone="green" />
        <Metric label="Penilaian tersimpan" value={loading ? '—' : data.hasil.length} detail="Seluruh riwayat" tone="amber" />
        <Metric label="Rata-rata nilai" value={loading || finalAverage === null ? '—' : `${finalAverage}%`} detail={`${overview.length} mapel dengan nilai`} tone="ink" />
      </section>

      <section aria-label="Filter dashboard" className="rounded-lg border border-border bg-surface p-3 sm:p-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-end sm:gap-3">
          <div className="min-w-0 flex-1 sm:flex-none">
            <label htmlFor="dashboard-kelas" className="mb-1 block text-xs font-medium text-text-muted">Filter kelas</label>
            <select
              id="dashboard-kelas"
              value={selectedKelas}
              onChange={(event) => handleKelasFilterChange(event.target.value)}
              className={SELECT_CLASS}
            >
              <option value="">Semua kelas</option>
              {data.kelas.map((kelas) => <option key={kelas} value={kelas}>{kelas}</option>)}
            </select>
          </div>
          <div className="min-w-0 flex-1 sm:flex-none">
            <label htmlFor="dashboard-mapel" className="mb-1 block text-xs font-medium text-text-muted">Filter mapel</label>
            <select
              id="dashboard-mapel"
              value={selectedMapel}
              onChange={(event) => setSelectedMapel(event.target.value)}
              className={SELECT_CLASS}
            >
              <option value="">Semua mapel</option>
              {mapelForKelas.map((mapel) => <option key={mapel} value={mapel}>{mapel}</option>)}
            </select>
          </div>
          {hasFilter && (
            <button
              type="button"
              onClick={() => { setSelectedKelas(''); setSelectedMapel('') }}
              className="min-h-11 w-full rounded-lg border border-border px-3 py-2 text-xs font-medium text-text-muted transition-colors hover:bg-gray-50 hover:text-text sm:w-auto"
            >
              Hapus filter
            </button>
          )}
          <span className="text-xs text-text-muted sm:ml-auto">
            {selectedKelas && <span className="mr-1 inline-flex rounded-full bg-amber-100 px-2 py-0.5 font-medium text-amber-700">{selectedKelas}</span>}
            {selectedMapel && <span className="inline-flex rounded-full bg-slate-100 px-2 py-0.5 font-medium text-slate-700">{selectedMapel}</span>}
          </span>
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-[minmax(0,1.45fr)_minmax(280px,0.8fr)] lg:gap-8">
        <div className="min-w-0">
          <div className="mb-3 flex items-end justify-between gap-3 sm:mb-4">
            <div className="min-w-0">
              <h3 className="text-base font-semibold text-text">Aktivitas penilaian</h3>
              <p className="mt-1 text-xs text-text-muted">Hasil terbaru yang masuk</p>
            </div>
            <button type="button" onClick={() => onNavigate('history')} className="min-h-11 shrink-0 text-xs font-semibold text-primary hover:text-primary-dark">Lihat riwayat</button>
          </div>
          {loading ? (
            <p className="border-y border-border py-8 text-sm text-text-muted">Memuat aktivitas...</p>
          ) : latest.length === 0 ? (
            <div className="border-y border-border py-8">
              <p className="text-sm font-medium text-text">Belum ada aktivitas penilaian</p>
              <p className="mt-1 text-xs text-text-muted">Mulai dengan mengunggah lembar jawaban siswa.</p>
            </div>
          ) : (
            <div className="divide-y divide-border border-y border-border">
              {latest.map((item, index) => {
                const percentage = Number(item.totalMaks) > 0 ? Math.round((Number(item.totalSkor) / Number(item.totalMaks)) * 100) : 0
                return (
                  <button key={`${item.nis}-${item.timestamp}-${index}`} type="button" onClick={() => onNavigate('history')} className="grid min-h-11 w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-3 text-left transition-colors hover:bg-white/70 sm:gap-4">
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium text-text">{item.namaSiswa}</span>
                      <span className="mt-1 block truncate text-xs text-text-muted">{item.kelas} · {item.mapel} · {formatDate(item.timestamp)}</span>
                    </span>
                    <span className={`shrink-0 text-sm font-semibold tabular-nums ${percentage >= 75 ? 'text-secondary' : percentage >= 55 ? 'text-warning' : 'text-danger'}`}>{percentage}%</span>
                  </button>
                )
              })}
            </div>
          )}
        </div>

        <aside className="min-w-0">
          <div className="mb-3 sm:mb-4">
            <h3 className="text-base font-semibold text-text">Rata-rata per mapel</h3>
            <p className="mt-1 text-xs text-text-muted">Rata-rata akhir tiap siswa</p>
          </div>
          {loading ? (
            <p className="border-y border-border py-8 text-sm text-text-muted">Menghitung nilai...</p>
          ) : overview.length === 0 ? (
            <p className="border-y border-border py-8 text-sm text-text-muted">Belum ada hasil untuk diringkas.</p>
          ) : (
            <div className="divide-y divide-border border-y border-border">
              {overview.slice(0, 6).map((subject) => (
                <div key={subject.mapel} className="py-3">
                  <div className="flex items-center justify-between gap-3">
                    <span className="truncate text-sm font-medium text-text">{subject.mapel}</span>
                    <span className="shrink-0 text-sm font-semibold tabular-nums text-text">{subject.average}%</span>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-200">
                    <div className="h-full rounded-full bg-emerald-500" style={{ width: `${Math.max(0, Math.min(100, subject.average))}%` }} />
                  </div>
                  <p className="mt-1 text-[11px] text-text-muted">{subject.assessed} siswa dinilai</p>
                </div>
              ))}
            </div>
          )}
          <button type="button" onClick={() => onNavigate('nilai')} className="mt-3 min-h-11 text-xs font-semibold text-primary hover:text-primary-dark">Buka rekap nilai</button>
        </aside>
      </section>

      {currentRoute === 'belum-dinilai' && (
        <section aria-label="Siswa belum dinilai" className="rounded-lg border border-danger/20 bg-surface p-4 sm:p-5">
          <div className="mb-3 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="text-base font-semibold text-text">Siswa belum dinilai</h3>
              <p className="mt-1 text-xs text-text-muted">Siswa yang belum menerima nilai per mata pelajaran.</p>
            </div>
            <button
              type="button"
              onClick={() => setCurrentRoute('')}
              aria-label="Tutup daftar siswa belum dinilai"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-text-muted transition-colors hover:bg-gray-100 hover:text-text"
            >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
          {loading ? (
            <p className="border-y border-border py-8 text-sm text-text-muted">Memuat data...</p>
          ) : Object.keys(displayedBelumDinilai).length === 0 ? (
            <div className="border-y border-border py-8">
              <p className="text-sm font-medium text-text">Semua siswa sudah dinilai</p>
              <p className="mt-1 text-xs text-text-muted">Tidak ada siswa yang belum mendapat nilai.</p>
            </div>
          ) : (
            <div className="divide-y divide-border border-y border-border">
              {Object.entries(displayedBelumDinilai).map(([mapel, kelasMap]) => {
                if (!kelasMap || Object.keys(kelasMap).length === 0) return null
                const totalUngraded = Object.values(kelasMap).reduce((sum, nisList) => sum + (nisList?.length || 0), 0)
                if (totalUngraded === 0) return null
                return (
                  <div key={mapel} className="border-t border-dotted border-border py-4">
                    <div className="flex items-center justify-between gap-3 border-b border-border pb-3">
                      <h4 className="truncate text-sm font-semibold capitalize text-text">{mapel}</h4>
                      <span className="shrink-0 text-xs font-semibold text-danger sm:text-sm">
                        {totalUngraded} siswa
                      </span>
                    </div>
                    <div className="grid gap-3 pt-3 sm:grid-cols-2">
                      {Object.entries(kelasMap).map(([kelas, nisList]) => {
                        if (!nisList || nisList.length === 0) return null
                        return (
                          <div key={kelas} className="rounded-lg border border-border bg-gray-50/60 p-3">
                            <div className="flex items-center justify-between gap-2">
                              <span className="truncate text-sm font-medium capitalize text-text">
                                {kelas} <span className="text-xs text-danger">({nisList.length})</span>
                              </span>
                            </div>
                            <ul className="mt-2 space-y-1">
                              {nisList.map((nis, idx) => {
                                const siswa = data.siswa.find((s) => String(s.nis) === String(nis))
                                return (
                                  <li key={`${nis}-${idx}`} className="truncate text-xs text-text-muted">
                                    {siswa ? siswa.nama : 'Siswa ' + nis}
                                  </li>
                                )
                              })}
                            </ul>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </section>
      )}

      <section className="border-t border-border pt-5">
        <div className="mb-3">
          <h3 className="text-base font-semibold text-text">Akses cepat</h3>
          <p className="mt-1 text-xs text-text-muted">Kelola data penilaian</p>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3">
          {quickActions.map((action) => (
            <button
              key={action.nav}
              type="button"
              onClick={() => {
                if (action.nav === 'belum-dinilai') {
                  setCurrentRoute((prev) => (prev === 'belum-dinilai' ? '' : 'belum-dinilai'))
                } else {
                  onNavigate(action.nav)
                }
              }}
              className={`min-h-11 border border-border bg-surface px-3 py-3 text-left transition-colors hover:border-primary/40 hover:bg-white sm:px-4 ${
                action.nav === 'belum-dinilai' && currentRoute === 'belum-dinilai' ? 'border-primary ring-1 ring-primary' : ''
              }`}
            >
              <span className={`block text-sm font-semibold ${action.tone}`}>{action.label}</span>
              <span className="mt-1 block text-xs text-text-muted">{action.meta}</span>
            </button>
          ))}
        </div>
      </section>
    </div>
  )
}
