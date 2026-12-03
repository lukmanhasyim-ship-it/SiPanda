import { useEffect, useState } from 'react'
import * as XLSX from 'xlsx'
import {
  analyzeAIIndication,
  analyzeAnswerSimilarity,
  fetchAnalysisResults,
  fetchRiwayatHasil,
} from '../services/hasilApi'

function getAnalysisItems(item) {
  if (Array.isArray(item.skorAnalitik)) return item.skorAnalitik
  try {
    return JSON.parse(item.skorAnalitik || '[]')
  } catch {
    return []
  }
}

function getRecordSummary(item) {
  const analysis = getAnalysisItems(item)
  const pgItems = analysis.filter((score) => /^Soal\s+\d+/i.test(score.aspek || ''))
  const essayItems = analysis.filter((score) => !/^Soal\s+\d+/i.test(score.aspek || ''))
  const skorPG = pgItems.reduce((sum, score) => sum + (Number(score.skor) || 0), 0)
  const maksPG = pgItems.reduce((sum, score) => sum + (Number(score.skorMaks) || 1), 0)
  const skorEsai = essayItems.reduce((sum, score) => sum + (Number(score.skor) || 0), 0)
  const maksEsai = essayItems.reduce((sum, score) => sum + (Number(score.skorMaks) || 4), 0)
  const totalMaks = Number(item.totalMaks) || 0
  const totalSkor = Number(item.totalSkor) || 0
  return {
    pgPercent: maksPG ? (skorPG / maksPG) * 100 : null,
    essayPercent: maksEsai ? (skorEsai / maksEsai) * 100 : null,
    overallPercent: totalMaks ? (totalSkor / totalMaks) * 100 : null,
  }
}

function average(values) {
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null
}

function combineGrades(records) {
  const groups = new Map()
  records.forEach((item) => {
    const key = [item.nis, item.kelas, item.mapel].join('|')
    if (!groups.has(key)) {
      groups.set(key, { ...item, pgResults: [], essayResults: [], overallResults: [] })
    }
    const group = groups.get(key)
    const summary = getRecordSummary(item)
    if (summary.pgPercent !== null) group.pgResults.push(summary.pgPercent)
    if (summary.essayPercent !== null) group.essayResults.push(summary.essayPercent)
    if (summary.pgPercent === null && summary.essayPercent === null && summary.overallPercent !== null) {
      group.overallResults.push(summary.overallPercent)
    }
    if (new Date(item.timestamp) > new Date(group.timestamp)) group.timestamp = item.timestamp
  })

  return [...groups.values()].map((group) => {
    const nilaiPG = average(group.pgResults)
    const nilaiEsai = average(group.essayResults)
    const componentGrades = [nilaiPG, nilaiEsai].filter((value) => value !== null)
    const nilaiAkhir = componentGrades.length
      ? Math.round(average(componentGrades))
      : Math.round(average(group.overallResults) || 0)
    return { ...group, nilaiPG, nilaiEsai, nilaiAkhir }
  })
}

function buildAnalysisKey(item) {
  return [item.nis, item.kelas, item.mapel].join('|')
}

function formatSimilarityMatches(matches, limit = 3) {
  if (!Array.isArray(matches) || matches.length === 0) return ''
  const sorted = [...matches].sort((left, right) => (Number(right.persentase) || 0) - (Number(left.persentase) || 0))
  const shown = sorted.slice(0, limit).map((match) => (
    `${match.nama || match.nis || 'Siswa'} (${Math.round(Number(match.persentase) || 0)}%)`
  ))
  const remaining = sorted.length - shown.length
  return remaining > 0 ? `${shown.join(', ')} +${remaining} lainnya` : shown.join(', ')
}

function collectSimilarityPairs(results) {
  const pairs = []
  const seen = new Set()
  results.forEach((result) => {
    if (!result || !result.indikasiMencontek) return
    const matches = Array.isArray(result.kemiripan) ? result.kemiripan : []
    matches.forEach((match) => {
      const otherNis = match.nis || match.nama || ''
      const pairKey = [result.nis, otherNis].sort().join('|')
      if (!otherNis || seen.has(pairKey)) return
      seen.add(pairKey)
      pairs.push({
        key: pairKey,
        kelas: result.kelas,
        mapel: result.mapel,
        siswaA: result.namaSiswa || result.nis,
        siswaB: match.nama || match.nis,
        persentase: Math.round(Number(match.persentase) || 0),
      })
    })
  })
  return pairs.sort((left, right) => right.persentase - left.persentase)
}

function getSheetName(mapel, usedNames) {
  let name = String(mapel || 'Tanpa Mapel').replace(/[\\/?*:[\]]/g, ' ').trim().slice(0, 31) || 'Tanpa Mapel'
  const baseName = name
  let suffix = 2
  while (usedNames.has(name.toLowerCase())) {
    const suffixText = ` (${suffix++})`
    name = `${baseName.slice(0, 31 - suffixText.length)}${suffixText}`
  }
  usedNames.add(name.toLowerCase())
  return name
}

function exportBySubject(rows) {
  if (rows.length === 0) return
  const workbook = XLSX.utils.book_new()
  const bySubject = new Map()

  rows.forEach((item) => {
    const subject = item.mapel || 'Tanpa Mapel'
    if (!bySubject.has(subject)) bySubject.set(subject, [])
    const score = item
    const analysis = item.analysis || null
    bySubject.get(subject).push({
      Tanggal: item.timestamp ? new Date(item.timestamp).toLocaleString('id-ID') : '',
      NIS: item.nis || '',
      Nama: item.namaSiswa || '',
      Kelas: item.kelas || '',
      'Nilai PG': score.nilaiPG === null ? '' : Math.round(score.nilaiPG),
      'Nilai Esai': score.nilaiEsai === null ? '' : Math.round(score.nilaiEsai),
      'Nilai Akhir': score.nilaiAkhir,
      'Terindikasi AI': analysis && analysis.indikasiAI ? 'Ya' : 'Tidak',
      'Terindikasi Mencontek': analysis && analysis.indikasiMencontek ? 'Ya' : 'Tidak',
      'Mirip Dengan': analysis ? formatSimilarityMatches(analysis.kemiripan) : '',
      'Catatan AI': analysis && analysis.alasanAI ? analysis.alasanAI : '',
    })
  })

  const usedNames = new Set()
  bySubject.forEach((data, subject) => {
    const worksheet = XLSX.utils.json_to_sheet(data)
    worksheet['!cols'] = [
      { wch: 22 }, { wch: 16 }, { wch: 28 }, { wch: 18 },
      { wch: 12 }, { wch: 14 }, { wch: 14 }, { wch: 16 },
      { wch: 20 }, { wch: 40 }, { wch: 48 },
    ]
    XLSX.utils.book_append_sheet(workbook, worksheet, getSheetName(subject, usedNames))
  })

  XLSX.writeFile(workbook, `nilai_akhir_${new Date().toISOString().slice(0, 10)}.xlsx`)
}

function AnalysisNotes({ analysis }) {
  if (!analysis || (!analysis.indikasiAI && !analysis.indikasiMencontek)) {
    return <span className="text-xs text-text-muted">-</span>
  }

  return (
    <div className="space-y-1.5">
      {analysis.indikasiMencontek && (
        <div>
          <span className="inline-flex items-center rounded-full bg-warning-light px-2 py-0.5 text-xs font-semibold text-amber-700">
            Terindikasi Mencontek
          </span>
          <p className="mt-1 text-xs text-text-muted">
            Mirip dengan: {formatSimilarityMatches(analysis.kemiripan) || '-'}
          </p>
        </div>
      )}
      {analysis.indikasiAI && (
        <div>
          <span className="inline-flex items-center rounded-full bg-accent-light px-2 py-0.5 text-xs font-semibold text-accent">
            Terindikasi AI
          </span>
          <p className="mt-1 text-xs text-text-muted">
            {analysis.alasanAI || 'Ciri gaya tulisan AI terdeteksi.'}
            {analysis.keyakinanAI ? ` (keyakinan ${Math.round(analysis.keyakinanAI)}%)` : ''}
          </p>
        </div>
      )}
    </div>
  )
}

export default function FinalGrades() {
  const [grades, setGrades] = useState([])
  const [analysisResults, setAnalysisResults] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filterKelas, setFilterKelas] = useState('')
  const [filterMapel, setFilterMapel] = useState('')
  const [analysisLoading, setAnalysisLoading] = useState('')
  const [analysisError, setAnalysisError] = useState('')
  const [analysisNotice, setAnalysisNotice] = useState('')

  async function loadAnalysis() {
    const data = await fetchAnalysisResults({})
    setAnalysisResults(Array.isArray(data) ? data : [])
  }

  useEffect(() => {
    let active = true
    fetchRiwayatHasil(5000)
      .then((data) => { if (active) setGrades(data || []) })
      .catch((err) => { if (active) setError(err.message || 'Gagal memuat nilai akhir') })
      .finally(() => { if (active) setLoading(false) })
    fetchAnalysisResults({})
      .then((data) => { if (active) setAnalysisResults(Array.isArray(data) ? data : []) })
      .catch(() => {})
    return () => { active = false }
  }, [])

  async function runAnalysis(type) {
    setAnalysisError('')
    setAnalysisNotice('')
    setAnalysisLoading(type)
    try {
      const payload = { kelas: filterKelas, mapel: filterMapel }
      const result = type === 'similarity'
        ? await analyzeAnswerSimilarity(payload)
        : await analyzeAIIndication(payload)
      const errors = Array.isArray(result?.errors) ? result.errors : []
      setAnalysisNotice(
        type === 'similarity'
          ? `Analisis kemiripan selesai: ${result?.analyzed || 0} jawaban diperiksa, ${result?.flagged || 0} terindikasi mencontek.`
          : `Analisis indikasi AI selesai: ${result?.analyzed || 0} jawaban diperiksa, ${result?.flagged || 0} terindikasi AI${errors.length ? `, ${errors.length} batch memakai heuristik` : ''}.`
      )
      await loadAnalysis()
    } catch (err) {
      setAnalysisError(err.message || 'Gagal menjalankan analisis')
    } finally {
      setAnalysisLoading('')
    }
  }

  const classes = [...new Set(grades.map((item) => item.kelas).filter(Boolean))].sort()
  const subjects = [...new Set(
    grades
      .filter((item) => !filterKelas || item.kelas === filterKelas)
      .map((item) => item.mapel)
      .filter(Boolean)
  )].sort()

  const handleFilterKelasChange = (value) => {
    setFilterKelas(value)
    if (!filterMapel) return
    const available = grades.some((item) => (
      (!value || item.kelas === value) && item.mapel === filterMapel
    ))
    if (!available) setFilterMapel('')
  }
  const analysisMap = new Map(analysisResults.map((result) => [result.key || buildAnalysisKey(result), result]))
  const combinedGrades = combineGrades(grades).map((item) => ({
    ...item,
    analysis: analysisMap.get(buildAnalysisKey(item)) || null,
  }))
  const filteredGrades = combinedGrades.filter((item) => (
    (!filterKelas || item.kelas === filterKelas) && (!filterMapel || item.mapel === filterMapel)
  ))
  const aiFlagged = filteredGrades.filter((item) => item.analysis?.indikasiAI)
  const cheatingFlagged = filteredGrades.filter((item) => item.analysis?.indikasiMencontek)
  const similarityPairs = collectSimilarityPairs(filteredGrades.map((item) => item.analysis).filter(Boolean))
  const isAnalyzing = Boolean(analysisLoading)

  return (
    <div className="mx-auto max-w-6xl space-y-4 sm:space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-text">Nilai Akhir</h2>
          <p className="mt-1 text-sm text-text-muted">Nilai akhir dihitung dari rata-rata nilai pilihan ganda dan esai.</p>
        </div>
        <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:items-center">
          <button
            type="button"
            onClick={() => runAnalysis('similarity')}
            disabled={isAnalyzing || filteredGrades.length === 0}
            title="Analisis kemiripan jawaban 90–100% sesuai filter kelas dan mapel aktif"
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-md bg-warning px-4 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.6 2A8.6 8.6 0 1112 3.4 8.6 8.6 0 0120.6 12z" />
            </svg>
            {analysisLoading === 'similarity' ? 'Menganalisis kemiripan...' : 'Analisis Kemiripan 90–100%'}
          </button>
          <button
            type="button"
            onClick={() => runAnalysis('ai')}
            disabled={isAnalyzing || filteredGrades.length === 0}
            title="Analisis indikasi jawaban yang dihasilkan AI sesuai filter kelas dan mapel aktif"
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-md bg-accent px-4 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3l1.8 4.2L18 9l-4.2 1.8L12 15l-1.8-4.2L6 9l4.2-1.8L12 3zM5 15l.9 2.1L8 18l-2.1.9L5 21l-.9-2.1L2 18l2.1-.9L5 15zm14 0l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15z" />
            </svg>
            {analysisLoading === 'ai' ? 'Menganalisis indikasi AI...' : 'Analisis Indikasi AI'}
          </button>
          <button
            type="button"
            onClick={() => exportBySubject(filteredGrades)}
            disabled={filteredGrades.length === 0}
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-primary-dark disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v12m0 0l4-4m-4 4l-4-4m-4 7v1a2 2 0 002 2h12a2 2 0 002-2v-1" />
            </svg>
            Ekspor Excel per Mapel
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 border-y border-border py-3 sm:flex sm:flex-wrap sm:items-center sm:gap-3">
        <select aria-label="Filter kelas" value={filterKelas} onChange={(event) => handleFilterKelasChange(event.target.value)} className="min-h-11 w-full rounded-md border border-border bg-white px-3 py-2 text-sm text-text sm:w-auto">
          <option value="">Semua kelas</option>
          {classes.map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
        <select aria-label="Filter mata pelajaran" value={filterMapel} onChange={(event) => setFilterMapel(event.target.value)} className="min-h-11 w-full rounded-md border border-border bg-white px-3 py-2 text-sm text-text sm:w-auto">
          <option value="">Semua mapel</option>
          {subjects.map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
        <span className="col-span-2 self-center text-xs tabular-nums text-text-muted sm:col-span-1 sm:ml-auto">{filteredGrades.length} hasil</span>
      </div>

      {analysisError && <p role="alert" className="rounded-md border border-danger/30 bg-danger-light px-4 py-3 text-sm text-danger">{analysisError}</p>}
      {analysisNotice && <p role="status" className="rounded-md border border-secondary/30 bg-secondary-light px-4 py-3 text-sm text-secondary-dark">{analysisNotice}</p>}

      {(aiFlagged.length > 0 || cheatingFlagged.length > 0 || similarityPairs.length > 0) && (
        <div className="rounded-lg border border-border bg-surface p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-text">Ringkasan Analisis</h3>
            <p className="text-xs text-text-muted">Label “terindikasi” adalah bantuan awal, bukan vonis final. Guru tetap perlu memverifikasi.</p>
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div className="rounded-md border border-accent/30 bg-accent-light px-3 py-2.5">
              <p className="text-xs font-medium text-text-muted">Terindikasi AI</p>
              <p className="text-lg font-semibold text-accent">{aiFlagged.length} siswa</p>
              {aiFlagged.length > 0 && (
                <p className="mt-1 text-xs text-text-muted">
                  {aiFlagged.map((item) => item.namaSiswa || item.nis).join(', ')}
                </p>
              )}
            </div>
            <div className="rounded-md border border-warning/30 bg-warning-light px-3 py-2.5">
              <p className="text-xs font-medium text-text-muted">Terindikasi Mencontek</p>
              <p className="text-lg font-semibold text-amber-700">{cheatingFlagged.length} siswa</p>
              {cheatingFlagged.length > 0 && (
                <p className="mt-1 text-xs text-text-muted">
                  {cheatingFlagged.map((item) => item.namaSiswa || item.nis).join(', ')}
                </p>
              )}
            </div>
          </div>
          {similarityPairs.length > 0 && (
            <div className="mt-4 border-t border-border pt-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-text-muted">Pasangan jawaban mirip 90–100%</p>
              <ul className="mt-2 space-y-1.5 text-sm text-text">
                {similarityPairs.map((pair) => (
                  <li key={pair.key} className="flex flex-wrap items-center gap-x-2">
                    <span className="font-medium">{pair.siswaA}</span>
                    <span className="text-text-muted">↔</span>
                    <span className="font-medium">{pair.siswaB}</span>
                    <span className="rounded-full bg-warning-light px-2 py-0.5 text-xs font-semibold text-amber-700">{pair.persentase}%</span>
                    <span className="text-xs text-text-muted">{pair.kelas} · {pair.mapel}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {error && <p role="alert" className="rounded-md border border-danger/30 bg-danger-light px-4 py-3 text-sm text-danger">{error}</p>}
      {loading ? (
        <p className="py-12 text-center text-sm text-text-muted">Memuat nilai akhir...</p>
      ) : filteredGrades.length === 0 ? (
        <p className="py-12 text-center text-sm text-text-muted">Belum ada nilai untuk ditampilkan.</p>
      ) : (
        <>
          {/* Mobile cards */}
          <div className="space-y-3 md:hidden">
            {filteredGrades.map((item, index) => (
              <article key={`${item.timestamp}-${item.nis}-${index}`} className="rounded-lg border border-border bg-surface p-4 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-text">{item.namaSiswa || '-'}</p>
                    <p className="mt-0.5 text-xs text-text-muted">NIS {item.nis || '-'}</p>
                    <p className="mt-1 text-xs text-text-muted">{item.kelas || '-'} · {item.mapel || '-'}</p>
                  </div>
                  <span className="shrink-0 rounded-full bg-primary-light px-3 py-1 text-sm font-bold tabular-nums text-primary">{item.nilaiAkhir}%</span>
                </div>

                <dl className="mt-3 grid grid-cols-2 gap-2 rounded-md bg-gray-50 px-3 py-2 text-xs">
                  <div>
                    <dt className="text-text-muted">Nilai PG</dt>
                    <dd className="mt-0.5 font-semibold tabular-nums text-text">{item.nilaiPG === null ? '-' : `${Math.round(item.nilaiPG)}%`}</dd>
                  </div>
                  <div className="text-right">
                    <dt className="text-text-muted">Nilai Esai</dt>
                    <dd className="mt-0.5 font-semibold tabular-nums text-text">{item.nilaiEsai === null ? '-' : `${Math.round(item.nilaiEsai)}%`}</dd>
                  </div>
                </dl>

                <div className="mt-3">
                  <AnalysisNotes analysis={item.analysis} />
                </div>

                <p className="mt-3 text-[11px] text-text-muted">{item.timestamp ? new Date(item.timestamp).toLocaleDateString('id-ID') : '-'}</p>
              </article>
            ))}
          </div>

          {/* Desktop table */}
          <div className="hidden overflow-x-auto rounded-lg border border-border bg-surface md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-gray-50/70 text-xs uppercase text-text-muted">
                <tr>
                  <th className="px-4 py-3 font-medium">Siswa</th>
                  <th className="px-4 py-3 font-medium">Kelas</th>
                  <th className="px-4 py-3 font-medium">Mapel</th>
                  <th className="px-4 py-3 text-right font-medium">PG</th>
                  <th className="px-4 py-3 text-right font-medium">Esai</th>
                  <th className="px-4 py-3 text-right font-medium">Nilai Akhir</th>
                  <th className="px-4 py-3 font-medium">Catatan</th>
                  <th className="px-4 py-3 font-medium">Tanggal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredGrades.map((item, index) => (
                  <tr key={`${item.timestamp}-${item.nis}-${index}`} className="hover:bg-gray-50/60">
                    <td className="px-4 py-3">
                      <p className="font-medium text-text">{item.namaSiswa || '-'}</p>
                      <p className="mt-0.5 text-xs text-text-muted">{item.nis || '-'}</p>
                    </td>
                    <td className="px-4 py-3 text-text">{item.kelas || '-'}</td>
                    <td className="px-4 py-3 text-text">{item.mapel || '-'}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-text">{item.nilaiPG === null ? '-' : `${Math.round(item.nilaiPG)}%`}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-text">{item.nilaiEsai === null ? '-' : `${Math.round(item.nilaiEsai)}%`}</td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums text-primary">{item.nilaiAkhir}%</td>
                    <td className="min-w-48 px-4 py-3">
                      <AnalysisNotes analysis={item.analysis} />
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-text-muted">{item.timestamp ? new Date(item.timestamp).toLocaleDateString('id-ID') : '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  )
}
