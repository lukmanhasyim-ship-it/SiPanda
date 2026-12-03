import { useState, useEffect, useMemo } from 'react'
import { fetchAllKelas } from '../services/kelasApi'
import { fetchAllMapelEntries } from '../services/mapelApi'
import Modal from './Modal'

function classNames(...classes) {
  return classes.filter(Boolean).join(' ')
}

const emptyAspek = () => ({
  nama: '',
  skor_4: '',
  skor_3: '',
  skor_2: '',
  skor_1: '',
})

export default function RubrikFormModal({ open, rubrik, onSave, onClose }) {
  const isEdit = !!rubrik
  const [kelas, setKelas] = useState(rubrik?.kelas || '')
  const [mapel, setMapel] = useState(rubrik?.mapel || '')
  const [aspekList, setAspekList] = useState(() => (
    rubrik?.aspek?.length > 0
      ? rubrik.aspek.map((a) => ({ ...a }))
      : [emptyAspek()]
  ))
  const [errors, setErrors] = useState({})
  const [kelasOptions, setKelasOptions] = useState([])
  const [mapelEntries, setMapelEntries] = useState([])

  useEffect(() => {
    fetchAllKelas().then(setKelasOptions).catch(() => {})
    fetchAllMapelEntries().then(setMapelEntries).catch(() => {})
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
    // Pertahankan mapel lama saat edit walau belum terdaftar di Database_Mapel.
    if (mapel && !seen.has(mapel.toLowerCase())) options.push(mapel)
    return options
  }, [mapelEntries, kelas, mapel])

  const handleKelasChange = (value) => {
    setKelas(value)
    setMapel((current) => {
      if (!current) return current
      const available = mapelEntries.some((entry) => (
        (!entry.kelas || entry.kelas === value) &&
        String(entry.mapel || '').toLowerCase() === current.toLowerCase()
      ))
      return available ? current : ''
    })
  }

  const handleAspekChange = (idx, field, value) => {
    setAspekList((prev) => {
      const next = [...prev]
      next[idx] = { ...next[idx], [field]: value }
      return next
    })
  }

  const addAspek = () => {
    setAspekList((prev) => [...prev, emptyAspek()])
  }

  const removeAspek = (idx) => {
    if (aspekList.length <= 1) return
    setAspekList((prev) => prev.filter((_, i) => i !== idx))
  }

  const validate = () => {
    const errs = {}
    if (!kelas) errs.kelas = 'Pilih kelas'
    if (!mapel) errs.mapel = 'Pilih mata pelajaran'

    const validAspek = aspekList.filter((a) => a.nama.trim())
    if (validAspek.length === 0) {
      errs.aspek = 'Minimal satu aspek penilaian diperlukan'
    }

    validAspek.forEach((a, i) => {
      if (!a.skor_4.trim()) errs[`skor_4_${i}`] = 'Required'
      if (!a.skor_3.trim()) errs[`skor_3_${i}`] = 'Required'
      if (!a.skor_2.trim()) errs[`skor_2_${i}`] = 'Required'
      if (!a.skor_1.trim()) errs[`skor_1_${i}`] = 'Required'
    })

    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!validate()) return

    const filteredAspek = aspekList
      .filter((a) => a.nama.trim())
      .map((a) => ({
        nama: a.nama.trim(),
        skor_4: a.skor_4.trim(),
        skor_3: a.skor_3.trim(),
        skor_2: a.skor_2.trim(),
        skor_1: a.skor_1.trim(),
      }))

    onSave({ kelas, mapel, aspek: filteredAspek })
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? 'Edit Rubrik' : 'Tambah Rubrik Baru'}
      footer={(
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 w-full rounded-xl px-4 py-2.5 text-sm font-medium text-text-muted transition-colors hover:bg-gray-100 hover:text-text sm:w-auto"
          >
            Batal
          </button>
          <button
            type="submit"
            form="rubrik-form"
            className="min-h-11 w-full rounded-xl bg-primary px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-primary-dark sm:w-auto"
          >
            {isEdit ? 'Simpan Perubahan' : 'Tambah Rubrik'}
          </button>
        </div>
      )}
    >
      <form id="rubrik-form" onSubmit={handleSubmit} className="space-y-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-text">
              Kelas <span className="text-danger">*</span>
            </label>
            <select
              value={kelas}
              onChange={(e) => handleKelasChange(e.target.value)}
              className={classNames(
                'min-h-11 w-full rounded-lg border bg-white px-3 py-2.5 text-sm',
                errors.kelas ? 'border-danger ring-1 ring-danger/20' : 'border-border focus:border-primary focus:ring-1 focus:ring-primary/20'
              )}
            >
              <option value="">-- Pilih Kelas --</option>
              {kelasOptions.map((k) => (
                <option key={k} value={k}>{k}</option>
              ))}
            </select>
            {errors.kelas && <p className="mt-1 text-xs text-danger">{errors.kelas}</p>}
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-text">
              Mata Pelajaran <span className="text-danger">*</span>
            </label>
            <select
              value={mapel}
              onChange={(e) => setMapel(e.target.value)}
              className={classNames(
                'min-h-11 w-full rounded-lg border bg-white px-3 py-2.5 text-sm',
                errors.mapel ? 'border-danger ring-1 ring-danger/20' : 'border-border focus:border-primary focus:ring-1 focus:ring-primary/20'
              )}
            >
              <option value="">-- Pilih Mapel --</option>
              {mapelOptions.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
            {errors.mapel && <p className="mt-1 text-xs text-danger">{errors.mapel}</p>}
            {kelas && mapelOptions.length === 0 && (
              <p className="mt-1 text-xs text-warning">Belum ada mapel terdaftar untuk kelas ini.</p>
            )}
          </div>
        </div>

        {/* Aspek */}
        <div>
          <div className="mb-3 flex items-center justify-between gap-2">
            <label className="text-sm font-medium text-text">
              Aspek Penilaian <span className="text-danger">*</span>
            </label>
            <button
              type="button"
              onClick={addAspek}
              className="inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-xs font-medium text-primary transition-colors hover:bg-primary-light/40 hover:text-primary-dark"
            >
              <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Tambah Aspek
            </button>
          </div>

          {errors.aspek && (
            <p className="mb-2 text-xs text-danger">{errors.aspek}</p>
          )}

          <div className="space-y-4">
            {aspekList.map((aspek, idx) => (
              <div key={idx} className="rounded-xl border border-border p-4">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <span className="text-xs font-medium uppercase tracking-wider text-text-muted">
                    Aspek #{idx + 1}
                  </span>
                  {aspekList.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeAspek(idx)}
                      className="inline-flex min-h-11 items-center rounded-lg px-2 text-xs font-medium text-danger transition-colors hover:bg-danger-light/40 hover:text-danger/80"
                    >
                      Hapus
                    </button>
                  )}
                </div>

                <div className="mb-3">
                  <input
                    type="text"
                    placeholder="Nama aspek (contoh: Tata Bahasa)"
                    value={aspek.nama}
                    onChange={(e) => handleAspekChange(idx, 'nama', e.target.value)}
                    className="min-h-11 w-full rounded-lg border border-border px-3 py-2 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary/20"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {[4, 3, 2, 1].map((skor) => (
                    <div key={skor}>
                      <label className="mb-1 block text-xs font-medium text-text-muted">
                        Skor {skor}
                      </label>
                      <textarea
                        rows={2}
                        placeholder={`Deskriptor untuk level ${skor === 4 ? 'Sangat Baik' : skor === 3 ? 'Baik' : skor === 2 ? 'Cukup' : 'Kurang'}`}
                        value={aspek[`skor_${skor}`]}
                        onChange={(e) => handleAspekChange(idx, `skor_${skor}`, e.target.value)}
                        className={classNames(
                          'w-full resize-none rounded-lg border px-3 py-2 text-sm outline-none',
                          errors[`skor_${skor}_${idx}`] ? 'border-danger ring-1 ring-danger/20' : 'border-border focus:border-primary focus:ring-1 focus:ring-primary/20'
                        )}
                      />
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </form>
    </Modal>
  )
}
