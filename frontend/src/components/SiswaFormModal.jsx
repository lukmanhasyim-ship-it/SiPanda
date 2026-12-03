import { useState, useEffect } from 'react'
import { fetchAllKelas } from '../services/kelasApi'
import Modal from './Modal'

function classNames(...classes) {
  return classes.filter(Boolean).join(' ')
}

const emptyForm = () => ({ nis: '', nama: '', kelas: '' })

export default function SiswaFormModal({ open, siswa, onSave, onClose }) {
  const isEdit = !!siswa
  const [form, setForm] = useState(() => (
    siswa ? { nis: siswa.nis, nama: siswa.nama, kelas: siswa.kelas } : emptyForm()
  ))
  const [errors, setErrors] = useState({})
  const [kelasOptions, setKelasOptions] = useState([])

  useEffect(() => {
    fetchAllKelas().then(setKelasOptions).catch(() => {})
  }, [])

  const handleChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }))
    setErrors((prev) => {
      const next = { ...prev }
      delete next[field]
      return next
    })
  }

  const validate = () => {
    const errs = {}
    if (!form.nis.trim()) errs.nis = 'NIS wajib diisi'
    if (!form.nama.trim()) errs.nama = 'Nama siswa wajib diisi'
    if (!form.kelas) errs.kelas = 'Pilih kelas'
    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!validate()) return
    onSave({ nis: form.nis.trim(), nama: form.nama.trim(), kelas: form.kelas })
  }

  const inputClass = (hasError, extra = '') => classNames(
    'min-h-11 w-full rounded-lg border px-3 py-2.5 text-sm outline-none transition-colors',
    hasError
      ? 'border-danger ring-1 ring-danger/20'
      : 'border-border focus:border-primary focus:ring-1 focus:ring-primary/20',
    extra
  )

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? 'Edit Siswa' : 'Tambah Siswa Baru'}
      size="max-w-lg"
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
            form="siswa-form"
            className="min-h-11 w-full rounded-xl bg-primary px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-primary-dark sm:w-auto"
          >
            {isEdit ? 'Simpan Perubahan' : 'Tambah Siswa'}
          </button>
        </div>
      )}
    >
      <form id="siswa-form" onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="mb-1.5 block text-sm font-medium text-text">
            NIS <span className="text-danger">*</span>
          </label>
          <input
            type="text"
            value={form.nis}
            onChange={(e) => handleChange('nis', e.target.value)}
            readOnly={isEdit}
            className={inputClass(errors.nis, isEdit ? 'cursor-not-allowed bg-gray-50 text-text-muted' : '')}
            placeholder="Contoh: 2024001"
          />
          {errors.nis && <p className="mt-1 text-xs text-danger">{errors.nis}</p>}
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-text">
            Nama Siswa <span className="text-danger">*</span>
          </label>
          <input
            type="text"
            value={form.nama}
            onChange={(e) => handleChange('nama', e.target.value)}
            className={inputClass(errors.nama)}
            placeholder="Nama lengkap siswa"
          />
          {errors.nama && <p className="mt-1 text-xs text-danger">{errors.nama}</p>}
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-text">
            Kelas <span className="text-danger">*</span>
          </label>
          <select
            value={form.kelas}
            onChange={(e) => handleChange('kelas', e.target.value)}
            className={inputClass(errors.kelas, 'bg-white')}
          >
            <option value="">-- Pilih Kelas --</option>
            {kelasOptions.map((k) => (
              <option key={k} value={k}>{k}</option>
            ))}
          </select>
          {errors.kelas && <p className="mt-1 text-xs text-danger">{errors.kelas}</p>}
        </div>
      </form>
    </Modal>
  )
}
