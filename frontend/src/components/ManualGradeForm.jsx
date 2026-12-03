import { useEffect, useMemo, useState } from 'react'
import { fetchSiswaByKelas } from '../services/siswaApi'
import { fetchAllKelas } from '../services/kelasApi'
import { fetchAllMapelEntries } from '../services/mapelApi'
import { fetchSoalByMapel } from '../services/hasilApi'

const OPTIONS = ['A', 'B', 'C', 'D', 'E']

function classNames(...classes) {
  return classes.filter(Boolean).join(' ')
}

export default function ManualGradeForm({ onSubmit, loading }) {
  const [kelas, setKelas] = useState('')
  const [mapel, setMapel] = useState('')
  const [nis, setNis] = useState('')
  const [kelasOptions, setKelasOptions] = useState([])
  const [mapelEntries, setMapelEntries] = useState([])
  const [siswaList, setSiswaList] = useState([])
  const [nomorSoal, setNomorSoal] = useState([])
  const [jawaban, setJawaban] = useState({})
  const [loadingSiswa, setLoadingSiswa] = useState(false)
  const [loadingSoal, setLoadingSoal] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    fetchAllKelas().then(setKelasOptions).catch(() => setError('Gagal memuat daftar kelas'))
    fetchAllMapelEntries().then(setMapelEntries).catch(() => setError('Gagal memuat daftar mapel'))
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
    return options
  }, [mapelEntries, kelas])

  const handleKelasChange = (value) => {
    setKelas(value)
    setMapel('')
    setNis('')
    setSiswaList([])
    setNomorSoal([])
    setJawaban({})
    setError('')
    setLoadingSiswa(Boolean(value))
    setLoadingSoal(false)
  }

  const handleMapelChange = (value) => {
    setMapel(value)
    setNomorSoal([])
    setJawaban({})
    setError('')
    setLoadingSoal(Boolean(value) && Boolean(kelas))
  }

  useEffect(() => {
    if (!kelas) return
    let active = true
    fetchSiswaByKelas(kelas)
      .then((data) => { if (active) setSiswaList(data) })
      .catch(() => { if (active) setError('Gagal memuat siswa untuk kelas ini') })
      .finally(() => { if (active) setLoadingSiswa(false) })
    return () => { active = false }
  }, [kelas])

  useEffect(() => {
    if (!kelas || !mapel) return
    let active = true
    fetchSoalByMapel(kelas, mapel)
      .then((items) => {
        if (active) setNomorSoal((items || []).filter((item) => item.tipe !== 'Uraian'))
      })
      .catch((err) => { if (active) setError(err.message || 'Gagal memuat kunci soal') })
      .finally(() => { if (active) setLoadingSoal(false) })
    return () => { active = false }
  }, [kelas, mapel])

  const handleSubmit = (event) => {
    event.preventDefault()
    setError('')
    if (!nis || !kelas || !mapel) {
      setError('Pilih kelas, mata pelajaran, dan siswa terlebih dahulu.')
      return
    }
    if (nomorSoal.length === 0) {
      setError('Belum ada kunci soal untuk mapel dan kelas ini di Database_Soal.')
      return
    }
    const unanswered = nomorSoal.find((item) => !jawaban[item.nomor])
    if (unanswered) {
      setError(`Jawaban soal nomor ${unanswered.nomor} belum dipilih.`)
      return
    }
    onSubmit({
      nis,
      kelas,
      mapel,
      jawaban: nomorSoal.map((item) => ({ nomor: item.nomor, jawaban: jawaban[item.nomor] })),
    })
  }

  const selectClass = 'min-h-11 w-full rounded-md border border-border bg-white px-3 py-2.5 text-sm text-text focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary/20'

  return (
    <form onSubmit={handleSubmit} className="mx-auto max-w-3xl space-y-4 sm:space-y-5">
      <section className="rounded-lg border border-border bg-surface p-4 shadow-sm sm:p-6">
        <div className="mb-4 flex items-start justify-between gap-3 sm:mb-5 sm:items-center sm:gap-4">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-text">Koreksi Pilihan Ganda</h2>
            <p className="mt-1 text-sm text-text-muted">Pilih jawaban siswa untuk setiap soal. Kunci dibaca dari Database_Soal.</p>
          </div>
          <span className="shrink-0 rounded-md bg-primary-light px-2.5 py-1 text-xs font-semibold text-primary">A-E</span>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <label className="block text-sm font-medium text-text">
            Kelas
            <select className={`${selectClass} mt-1.5`} value={kelas} onChange={(event) => handleKelasChange(event.target.value)}>
              <option value="">Pilih kelas</option>
              {kelasOptions.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
          <label className="block text-sm font-medium text-text">
            Mata Pelajaran
            <select className={`${selectClass} mt-1.5 disabled:bg-gray-50 disabled:text-text-muted`} value={mapel} onChange={(event) => handleMapelChange(event.target.value)} disabled={!kelas}>
              <option value="">{kelas ? 'Pilih mapel' : 'Pilih kelas dulu'}</option>
              {mapelOptions.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
            {kelas && mapelOptions.length === 0 && (
              <span className="mt-1 block text-xs text-warning">Belum ada mapel untuk kelas ini.</span>
            )}
          </label>
          <label className="block text-sm font-medium text-text">
            Siswa
            <select className={`${selectClass} mt-1.5 disabled:bg-gray-50 disabled:text-text-muted`} value={nis} onChange={(event) => setNis(event.target.value)} disabled={!kelas || loadingSiswa}>
              <option value="">{loadingSiswa ? 'Memuat siswa...' : 'Pilih siswa'}</option>
              {siswaList.map((siswa) => <option key={siswa.nis} value={siswa.nis}>{siswa.nis} - {siswa.nama}</option>)}
            </select>
          </label>
        </div>
      </section>

      {kelas && mapel && (
        <section className="rounded-lg border border-border bg-surface shadow-sm">
          <div className="flex items-center justify-between border-b border-border px-4 py-3.5 sm:px-6">
            <h3 className="text-sm font-semibold text-text">Jawaban Siswa</h3>
            <span className="text-xs tabular-nums text-text-muted">
              {loadingSoal ? 'Memuat soal...' : `${nomorSoal.length} soal PG`}
            </span>
          </div>
          {loadingSoal ? (
            <p className="px-4 py-8 text-center text-sm text-text-muted">Memuat daftar soal untuk mapel ini...</p>
          ) : nomorSoal.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-warning">Kunci soal pilihan ganda untuk mapel dan kelas ini belum tersedia.</p>
          ) : (
            <div className="divide-y divide-border">
              {nomorSoal.map((item) => (
                <fieldset key={item.nomor} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-6">
                  <legend className="sr-only">Soal {item.nomor}</legend>
                  <span className="w-16 shrink-0 text-sm font-semibold tabular-nums text-text">Soal {item.nomor}</span>
                  <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={`Jawaban soal ${item.nomor}`}>
                    {OPTIONS.map((option) => (
                      <label key={option} className={classNames(
                        'flex h-11 w-11 cursor-pointer items-center justify-center rounded-md border text-sm font-semibold transition-colors',
                        jawaban[item.nomor] === option
                          ? 'border-primary bg-primary text-white'
                          : 'border-border bg-white text-text hover:border-primary/60'
                      )}>
                        <input
                          className="sr-only"
                          type="radio"
                          name={`jawaban-${item.nomor}`}
                          value={option}
                          checked={jawaban[item.nomor] === option}
                          onChange={() => setJawaban((previous) => ({ ...previous, [item.nomor]: option }))}
                        />
                        {option}
                      </label>
                    ))}
                  </div>
                </fieldset>
              ))}
            </div>
          )}
        </section>
      )}

      {error && <p role="alert" className="break-words rounded-md border border-danger/30 bg-danger-light px-4 py-3 text-sm text-danger">{error}</p>}

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
        <span className="text-xs text-text-muted sm:text-sm">Jumlah soal mengikuti Database_Soal untuk mapel terpilih.</span>
        <button
          type="submit"
          disabled={loading || loadingSoal || nomorSoal.length === 0}
          className="min-h-11 w-full rounded-md bg-primary px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-primary-dark disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
        >
          {loading ? 'Menyimpan...' : 'Simpan Koreksi'}
        </button>
      </div>
    </form>
  )
}
