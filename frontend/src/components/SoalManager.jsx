import { useEffect, useMemo, useState } from 'react'
import { addSoal, updateSoal, deleteSoal, fetchAllSoal } from '../services/soalApi'
import { fetchAllKelas } from '../services/kelasApi'
import { fetchAllMapelEntries } from '../services/mapelApi'

const OPTIONS = ['A', 'B', 'C', 'D', 'E']

function tipeBadge(tipe) {
  const isUraian = tipe === 'Uraian'
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
        isUraian ? 'bg-warning-light text-warning' : 'bg-primary-light text-primary'
      }`}
    >
      {isUraian ? 'Uraian' : 'PG'}
    </span>
  )
}

function KunciBadge({ item }) {
  if (item.tipe === 'Uraian') return <span className="text-xs text-text-muted">Tanpa kunci</span>
  return (
    <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-primary-light font-semibold text-primary">{item.kunci}</span>
  )
}

export default function SoalManager() {
  const [soalList, setSoalList] = useState([])
  const [kelasOptions, setKelasOptions] = useState([])
  const [mapelEntries, setMapelEntries] = useState([])
  const [kelas, setKelas] = useState('')
  const [mapel, setMapel] = useState('')
  const [nomor, setNomor] = useState('')
  const [tipe, setTipe] = useState('PG')
  const [kunci, setKunci] = useState('A')
  const [soal, setSoal] = useState('')
  const [editing, setEditing] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [toast, setToast] = useState('')

  useEffect(() => {
    let active = true
    Promise.all([fetchAllKelas(), fetchAllMapelEntries(), fetchAllSoal()])
      .then(([kelasData, mapelData, soalData]) => {
        if (!active) return
        setKelasOptions(kelasData)
        setMapelEntries(mapelData)
        setSoalList(soalData)
      })
      .catch((err) => { if (active) setError(err.message || 'Gagal memuat bank soal') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  const mapelOptions = useMemo(() => {
    const seen = new Set()
    const options = []
    for (const entry of mapelEntries) {
      if (entry.kelas && entry.kelas !== kelas) continue
      const key = String(entry.mapel || '').trim().toLowerCase()
      if (!key || seen.has(key)) continue
      seen.add(key)
      options.push(entry.mapel)
    }
    // Saat edit, pertahankan mapel soal lama walau belum terdaftar.
    if (editing?.mapel && !seen.has(editing.mapel.toLowerCase())) options.push(editing.mapel)
    return options
  }, [mapelEntries, kelas, editing])

  const handleKelasChange = (value) => {
    setKelas(value)
    setMapel('')
  }

  const loadSoal = async () => {
    try {
      setError('')
      setSoalList(await fetchAllSoal())
    } catch (err) {
      setError(err.message || 'Gagal memuat bank soal')
    }
  }

  const resetForm = () => {
    setEditing(null)
    setKelas('')
    setMapel('')
    setNomor('')
    setTipe('PG')
    setKunci('A')
    setSoal('')
  }

  const startEdit = (item) => {
    setEditing(item)
    setKelas(item.kelas || '')
    setMapel(item.mapel || '')
    setNomor(item.nomor || '')
    setTipe(item.tipe === 'Uraian' ? 'Uraian' : 'PG')
    setKunci(item.kunci || 'A')
    setSoal(item.soal || '')
    setError('')
    setToast('')
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (!kelas || !mapel || !/^\d+$/.test(nomor)) {
      setError('Pilih kelas, mapel, dan isi nomor soal berupa angka.')
      return
    }
    if (tipe === 'PG' && !OPTIONS.includes(kunci)) {
      setError('Kunci jawaban PG wajib dipilih antara A sampai E.')
      return
    }
    if (tipe === 'Uraian' && !soal.trim()) {
      setError('Teks soal uraian wajib diisi.')
      return
    }
    setSaving(true)
    setError('')
    try {
      if (editing) {
        await updateSoal({ kelas, mapel, nomor, kunci, tipe, soal })
        setToast('Soal berhasil diperbarui.')
      } else {
        await addSoal({ kelas, mapel, nomor, kunci, tipe, soal })
        setToast('Soal berhasil ditambahkan.')
      }
      resetForm()
      await loadSoal()
    } catch (err) {
      setError(err.message || 'Gagal menyimpan soal')
    } finally {
      setSaving(false)
      window.setTimeout(() => setToast(''), 3000)
    }
  }

  const handleDelete = async (item) => {
    const label = `soal ${item.nomor} ${item.mapel} (${item.kelas})`
    if (!window.confirm(`Hapus ${label}?`)) return
    try {
      await deleteSoal(item)
      setToast('Soal berhasil dihapus.')
      if (editing && editing.kelas === item.kelas && editing.mapel === item.mapel && editing.nomor === item.nomor) {
        resetForm()
      }
      await loadSoal()
    } catch (err) {
      setError(err.message || 'Gagal menghapus soal')
    } finally {
      window.setTimeout(() => setToast(''), 3000)
    }
  }

  const groupedSoal = soalList.reduce((mapelGroups, item) => {
    const mapelName = item.mapel || 'Tanpa Mapel'
    const kelasName = item.kelas || 'Semua kelas'
    if (!mapelGroups.has(mapelName)) mapelGroups.set(mapelName, new Map())
    const kelasGroups = mapelGroups.get(mapelName)
    if (!kelasGroups.has(kelasName)) kelasGroups.set(kelasName, [])
    kelasGroups.get(kelasName).push(item)
    return mapelGroups
  }, new Map())

  return (
    <div className="mx-auto max-w-4xl space-y-4 sm:space-y-5">
      <div>
        <h2 className="text-base font-semibold text-text">Bank Soal</h2>
        <p className="mt-1 text-sm text-text-muted">Kelola teks soal dan kunci per nomor, kelas, dan mata pelajaran. Teks soal dipakai AI untuk menganalisis jawaban siswa lebih akurat.</p>
      </div>

      {toast && <p role="status" className="rounded-md border border-secondary/30 bg-secondary-light px-4 py-3 text-sm text-secondary">{toast}</p>}
      {error && <p role="alert" className="rounded-md border border-danger/30 bg-danger-light px-4 py-3 text-sm text-danger">{error}</p>}

      <form onSubmit={handleSubmit} className="space-y-4 rounded-lg border border-border bg-surface p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-text">{editing ? 'Edit Soal' : 'Tambah Soal'}</h3>
          {editing && (
            <button type="button" onClick={resetForm} className="min-h-11 text-xs font-medium text-text-muted underline-offset-2 hover:text-text hover:underline">
              Batal edit
            </button>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
          <label className="text-sm font-medium text-text">
            Kelas
            <select
              required
              value={kelas}
              onChange={(event) => handleKelasChange(event.target.value)}
              disabled={Boolean(editing)}
              className="mt-1.5 min-h-11 w-full rounded-md border border-border bg-white px-3 py-2.5 text-sm disabled:bg-gray-100 disabled:text-text-muted"
            >
              <option value="">Pilih kelas</option>
              {kelasOptions.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
          <label className="text-sm font-medium text-text">
            Mapel
            <select
              required
              value={mapel}
              onChange={(event) => setMapel(event.target.value)}
              disabled={Boolean(editing) || !kelas}
              className="mt-1.5 min-h-11 w-full rounded-md border border-border bg-white px-3 py-2.5 text-sm disabled:bg-gray-100 disabled:text-text-muted"
            >
              <option value="">{kelas ? 'Pilih mapel' : 'Pilih kelas dulu'}</option>
              {mapelOptions.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
            {kelas && mapelOptions.length === 0 && (
              <span className="mt-1 block text-xs text-warning">Belum ada mapel untuk kelas ini.</span>
            )}
          </label>
          <label className="text-sm font-medium text-text">
            No. soal
            <input
              required
              min="1"
              step="1"
              type="number"
              value={nomor}
              onChange={(event) => setNomor(event.target.value)}
              disabled={Boolean(editing)}
              className="mt-1.5 min-h-11 w-full rounded-md border border-border bg-white px-3 py-2.5 text-sm disabled:bg-gray-100 disabled:text-text-muted"
            />
          </label>
          <label className="text-sm font-medium text-text">
            Tipe soal
            <select
              value={tipe}
              onChange={(event) => setTipe(event.target.value)}
              className="mt-1.5 min-h-11 w-full rounded-md border border-border bg-white px-3 py-2.5 text-sm"
            >
              <option value="PG">Pilihan Ganda</option>
              <option value="Uraian">Uraian</option>
            </select>
          </label>
        </div>

        <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:gap-4">
          <label className="text-sm font-medium text-text">
            Teks soal {tipe === 'Uraian' ? '(wajib)' : '(opsional)'}
            <textarea
              rows={3}
              value={soal}
              onChange={(event) => setSoal(event.target.value)}
              placeholder={tipe === 'Uraian' ? 'Tulis pertanyaan uraian selengkapnya...' : 'Tulis pertanyaan pilihan ganda (opsional, membantu AI memahami konteks)...'}
              className="mt-1.5 w-full rounded-md border border-border bg-white px-3 py-2.5 text-sm"
            />
          </label>
          {tipe === 'PG' ? (
            <label className="text-sm font-medium text-text">
              Kunci
              <select
                value={kunci}
                onChange={(event) => setKunci(event.target.value)}
                className="mt-1.5 min-h-11 w-full rounded-md border border-border bg-white px-3 py-2.5 text-sm sm:w-24"
              >
                {OPTIONS.map((option) => <option key={option} value={option}>{option}</option>)}
              </select>
            </label>
          ) : (
            <div className="flex items-end pb-1">
              <p className="max-w-36 text-xs leading-relaxed text-text-muted">Soal uraian dinilai AI berdasarkan rubrik, tanpa kunci A-E.</p>
            </div>
          )}
        </div>

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          {editing && (
            <button type="button" onClick={resetForm} className="min-h-11 w-full rounded-md border border-border px-4 py-2.5 text-sm font-medium text-text transition-colors hover:bg-gray-50 sm:w-auto">
              Batal
            </button>
          )}
          <button
            type="submit"
            disabled={saving || kelasOptions.length === 0 || mapelOptions.length === 0}
            className="min-h-11 w-full rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-primary-dark disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
          >
            {saving ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Tambah Soal'}
          </button>
        </div>
      </form>

      <section className="rounded-lg border border-border bg-surface shadow-sm">
        <div className="flex items-center justify-between border-b border-border px-4 py-3.5 sm:px-5">
          <h3 className="text-sm font-semibold text-text">Daftar Soal</h3>
          <span className="text-xs tabular-nums text-text-muted">{loading ? 'Memuat...' : `${soalList.length} soal`}</span>
        </div>
        {loading ? (
          <p className="px-5 py-8 text-center text-sm text-text-muted">Memuat soal...</p>
        ) : soalList.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-text-muted">Belum ada soal di bank soal.</p>
        ) : (
          <div className="divide-y divide-border">
            {[...groupedSoal.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([mapelName, kelasGroups]) => {
              const subjectCount = [...kelasGroups.values()].reduce((sum, questions) => sum + questions.length, 0)
              return (
                <details key={mapelName} className="group">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3.5 hover:bg-gray-50/70 sm:px-5 sm:py-4 [&::-webkit-details-marker]:hidden">
                    <span className="flex min-w-0 items-center gap-3">
                      <svg className="h-4 w-4 shrink-0 text-text-muted transition-transform group-open:rotate-90" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
                      <span className="truncate text-sm font-semibold text-text">{mapelName}</span>
                    </span>
                    <span className="shrink-0 text-xs tabular-nums text-text-muted">{kelasGroups.size} kelas · {subjectCount} soal</span>
                  </summary>
                  <div className="divide-y divide-border border-t border-border bg-gray-50/40">
                    {[...kelasGroups.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([kelasName, questions]) => (
                      <details key={`${mapelName}|${kelasName}`} className="group/kelas">
                        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-4 py-2.5 pl-8 hover:bg-gray-50 sm:px-5 sm:py-3 sm:pl-10 [&::-webkit-details-marker]:hidden">
                          <span className="flex min-w-0 items-center gap-2">
                            <svg className="h-3.5 w-3.5 shrink-0 text-text-muted transition-transform group-open/kelas:rotate-90" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
                            <span className="truncate text-sm font-medium text-text">{kelasName}</span>
                          </span>
                          <span className="shrink-0 text-xs tabular-nums text-text-muted">{questions.length} soal</span>
                        </summary>

                        {/* Mobile cards */}
                        <ul className="divide-y divide-border border-t border-border bg-white md:hidden">
                          {[...questions].sort((a, b) => Number(a.nomor) - Number(b.nomor)).map((item) => (
                            <li key={`${item.kelas}|${item.mapel}|${item.nomor}`} className="px-4 py-3">
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex min-w-0 flex-wrap items-center gap-2">
                                  <span className="text-sm font-semibold tabular-nums text-text">Soal {item.nomor}</span>
                                  {tipeBadge(item.tipe)}
                                  <KunciBadge item={item} />
                                </div>
                                <div className="flex shrink-0 gap-1">
                                  <button type="button" onClick={() => startEdit(item)} className="flex h-11 w-11 items-center justify-center rounded-lg text-text-muted transition-colors hover:bg-primary-light/50 hover:text-primary" title="Edit soal" aria-label={`Edit soal ${item.nomor}`}>
                                    <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
                                  </button>
                                  <button type="button" onClick={() => handleDelete(item)} className="flex h-11 w-11 items-center justify-center rounded-lg text-text-muted transition-colors hover:bg-danger-light/50 hover:text-danger" title="Hapus soal" aria-label={`Hapus soal ${item.nomor}`}>
                                    <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                                  </button>
                                </div>
                              </div>
                              {item.soal ? (
                                <p className="mt-2 line-clamp-3 break-words text-xs leading-relaxed text-text-muted">{item.soal}</p>
                              ) : (
                                <p className="mt-2 text-xs text-warning">Belum ada teks soal</p>
                              )}
                            </li>
                          ))}
                        </ul>

                        {/* Desktop table */}
                        <div className="hidden overflow-x-auto border-t border-border bg-white md:block">
                          <table className="w-full text-sm">
                            <thead>
                              <tr className="border-b border-border text-left text-xs uppercase text-text-muted">
                                <th className="px-5 py-2.5 pl-14 font-medium">No. Soal</th>
                                <th className="px-4 py-2.5 font-medium">Tipe</th>
                                <th className="px-4 py-2.5 font-medium">Soal</th>
                                <th className="px-4 py-2.5 font-medium">Kunci</th>
                                <th className="px-4 py-2.5 text-right font-medium">Aksi</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                              {[...questions].sort((a, b) => Number(a.nomor) - Number(b.nomor)).map((item) => (
                                <tr key={`${item.kelas}|${item.mapel}|${item.nomor}`}>
                                  <td className="whitespace-nowrap px-5 py-2.5 pl-14 tabular-nums text-text">Soal {item.nomor}</td>
                                  <td className="whitespace-nowrap px-4 py-2.5">{tipeBadge(item.tipe)}</td>
                                  <td className="max-w-xs px-4 py-2.5 text-text-muted">
                                    {item.soal ? (
                                      <span className="line-clamp-2" title={item.soal}>{item.soal}</span>
                                    ) : (
                                      <span className="text-warning">Belum ada teks soal</span>
                                    )}
                                  </td>
                                  <td className="px-4 py-2.5">
                                    <KunciBadge item={item} />
                                  </td>
                                  <td className="whitespace-nowrap px-4 py-2.5 text-right">
                                    <button type="button" onClick={() => startEdit(item)} className="rounded p-1.5 text-text-muted hover:bg-primary-light/50 hover:text-primary" title="Edit soal" aria-label={`Edit soal ${item.nomor}`}>
                                      <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
                                    </button>
                                    <button type="button" onClick={() => handleDelete(item)} className="rounded p-1.5 text-text-muted hover:bg-danger-light/50 hover:text-danger" title="Hapus soal" aria-label={`Hapus soal ${item.nomor}`}>
                                      <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                                    </button>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </details>
                    ))}
                  </div>
                </details>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
