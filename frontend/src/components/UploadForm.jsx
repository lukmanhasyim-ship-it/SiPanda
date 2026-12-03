import { useState, useRef, useEffect, useMemo } from 'react'
import { fetchSiswaByKelas } from '../services/siswaApi'
import { fetchAllKelas } from '../services/kelasApi'
import { fetchAllMapelEntries } from '../services/mapelApi'

const MAX_IMAGES = 10
const MAX_TOTAL_SIZE = 15 * 1024 * 1024

function classNames(...classes) {
  return classes.filter(Boolean).join(' ')
}

export default function UploadForm({ onSubmit, loading }) {
  const [images, setImages] = useState([])
  const [nis, setNis] = useState('')
  const [kelas, setKelas] = useState('')
  const [mapel, setMapel] = useState('')
  const [errors, setErrors] = useState({})
  const [dragOver, setDragOver] = useState(false)
  const [siswaList, setSiswaList] = useState([])
  const [siswaTerpilih, setSiswaTerpilih] = useState(null)
  const [nisLoading, setNisLoading] = useState(false)
  const [kelasOptions, setKelasOptions] = useState([])
  const [mapelEntries, setMapelEntries] = useState([])
  const cameraInputRef = useRef(null)
  const galleryInputRef = useRef(null)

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
    return options
  }, [mapelEntries, kelas])

  useEffect(() => {
    if (!kelas) return
    let active = true
    fetchSiswaByKelas(kelas)
      .then((data) => { if (active) setSiswaList(data) })
      .catch(() => { if (active) setSiswaList([]) })
      .finally(() => { if (active) setNisLoading(false) })
    return () => { active = false }
  }, [kelas])

  const handleFiles = (fileList) => {
    const selectedFiles = Array.from(fileList || [])
    if (selectedFiles.length === 0) return

    const invalidFile = selectedFiles.find((file) => !file.type.startsWith('image/'))
    if (invalidFile) {
      setErrors((prev) => ({ ...prev, image: `${invalidFile.name}: hanya file gambar yang diizinkan` }))
      return
    }

    const oversizedFile = selectedFiles.find((file) => file.size > 10 * 1024 * 1024)
    if (oversizedFile) {
      setErrors((prev) => ({ ...prev, image: `${oversizedFile.name}: ukuran file maksimal 10MB` }))
      return
    }

    const newFiles = selectedFiles.filter((file) => !images.some((item) => item.file.name === file.name && item.file.size === file.size))
    if (images.length + newFiles.length > MAX_IMAGES) {
      setErrors((prev) => ({ ...prev, image: `Maksimal ${MAX_IMAGES} gambar untuk satu penilaian` }))
      return
    }
    const totalSize = [...images.map((item) => item.file.size), ...newFiles.map((file) => file.size)].reduce((sum, size) => sum + size, 0)
    if (totalSize > MAX_TOTAL_SIZE) {
      setErrors((prev) => ({ ...prev, image: 'Ukuran total seluruh gambar maksimal 15MB' }))
      return
    }

    setImages((current) => {
      const additions = selectedFiles
        .filter((file) => !current.some((item) => item.file.name === file.name && item.file.size === file.size))
        .map((file) => ({ file, preview: URL.createObjectURL(file) }))
      return [...current, ...additions]
    })
    setErrors((prev) => {
      const next = { ...prev }
      delete next.image
      return next
    })
  }

  const handleDrop = (e) => {
    e.preventDefault()
    setDragOver(false)
    handleFiles(e.dataTransfer.files)
  }

  const handleDragOver = (e) => {
    e.preventDefault()
    setDragOver(true)
  }

  const handleDragLeave = () => setDragOver(false)

  const handleSelectSiswa = (e) => {
    const selectedNis = e.target.value
    setNis(selectedNis)
    const siswa = siswaList.find((s) => s.nis === selectedNis)
    setSiswaTerpilih(siswa || null)
    if (siswa) {
      setErrors((prev) => {
        const next = { ...prev }
        delete next.nis
        return next
      })
    }
  }

  const handleSelectKelas = (e) => {
    const selectedKelas = e.target.value
    setNis('')
    setSiswaTerpilih(null)
    setSiswaList([])
    setNisLoading(Boolean(selectedKelas))
    setKelas(selectedKelas)
    setMapel('')
  }

  const handleSubmit = async (e) => {
    e.preventDefault()

    const newErrors = {}
    if (images.length === 0) newErrors.image = 'Pilih minimal satu gambar lembar jawaban'
    if (!nis) newErrors.nis = 'Pilih siswa'
    if (!kelas) newErrors.kelas = 'Pilih kelas'
    if (!mapel) newErrors.mapel = 'Pilih mata pelajaran'

    setErrors(newErrors)
    if (Object.keys(newErrors).length > 0) return

    const toBase64 = (file) => new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve({
        data: String(reader.result).split(',')[1],
        mimeType: file.type || 'image/jpeg',
        fileName: file.name,
      })
      reader.onerror = () => reject(new Error(`Gagal membaca file ${file.name}`))
      reader.readAsDataURL(file)
    })

    try {
      const scannedImages = await Promise.all(images.map(({ file }) => toBase64(file)))
      onSubmit({ images: scannedImages, nis, kelas, mapel })
    } catch (err) {
      setErrors({ image: err.message })
    }
  }

  const resetForm = () => {
    images.forEach(({ preview }) => URL.revokeObjectURL(preview))
    setImages([])
    setNis('')
    setKelas('')
    setMapel('')
    setSiswaTerpilih(null)
    setSiswaList([])
    setErrors({})
    if (cameraInputRef.current) cameraInputRef.current.value = ''
    if (galleryInputRef.current) galleryInputRef.current.value = ''
  }

  const inputClass = (hasError, disabled = false) => classNames(
    'w-full rounded-lg border bg-white px-3 py-2.5 text-text transition-all duration-150',
    hasError ? 'border-danger ring-1 ring-danger/20' : 'border-border focus:border-primary focus:ring-1 focus:ring-primary/20',
    disabled && 'cursor-not-allowed opacity-50'
  )

  return (
    <form onSubmit={handleSubmit} className="mx-auto max-w-2xl space-y-5">
      {/* Upload Area */}
      <div className="rounded-xl border border-border bg-surface p-4 shadow-sm sm:p-6">
        <h2 className="mb-4 flex items-center gap-2 text-base font-semibold text-text">
          <svg className="h-5 w-5 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
          Unggah Lembar Jawaban
        </h2>

        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={(e) => {
            handleFiles(e.target.files)
            e.target.value = ''
          }}
          className="hidden"
        />
        <input
          ref={galleryInputRef}
          type="file"
          accept="image/*"
          multiple
          onChange={(e) => {
            handleFiles(e.target.files)
            e.target.value = ''
          }}
          className="hidden"
        />

        <div
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          className={classNames(
            'relative rounded-xl border-2 border-dashed p-4 text-center transition-all duration-200 sm:p-8',
            dragOver
              ? 'border-primary bg-primary-light'
              : images.length > 0
              ? 'border-secondary bg-secondary-light'
              : 'border-border bg-gray-50'
          )}
        >
          {images.length > 0 ? (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3">
                {images.map(({ file, preview }, index) => (
                  <div key={`${file.name}-${file.size}`} className="relative rounded-lg border border-border bg-white p-2 text-left">
                    <button
                      type="button"
                      aria-label={`Hapus ${file.name}`}
                      onClick={(event) => {
                        event.stopPropagation()
                        URL.revokeObjectURL(preview)
                        setImages((current) => current.filter((item) => item.preview !== preview))
                      }}
                      className="absolute right-1 top-1 flex h-11 w-11 items-center justify-center rounded-full bg-white/95 text-danger shadow-sm transition-colors hover:bg-danger-light"
                    >
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                    <img src={preview} alt={`Pratinjau lembar ${index + 1}`} className="h-28 w-full rounded-md object-contain sm:h-32" />
                    <p className="mt-2 truncate pr-10 text-xs font-medium text-text">{index + 1}. {file.name}</p>
                    <p className="text-xs text-text-muted">{(file.size / 1024 / 1024).toFixed(1)} MB</p>
                  </div>
                ))}
              </div>
              <p className="text-xs text-text-muted">{images.length} lembar dipilih (maks. {MAX_IMAGES}).</p>
              {images.length < MAX_IMAGES && (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button type="button" onClick={() => cameraInputRef.current?.click()} className="flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border bg-white px-4 py-2.5 text-sm font-medium text-text transition-colors hover:bg-gray-50">
                    <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                    Ambil foto
                  </button>
                  <button type="button" onClick={() => galleryInputRef.current?.click()} className="flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border bg-white px-4 py-2.5 text-sm font-medium text-text transition-colors hover:bg-gray-50">
                    <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                    Tambah dari galeri
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-primary-light">
                <svg className="h-7 w-7 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                </svg>
              </div>
              <div>
                <p className="text-sm font-medium text-text">Ambil foto atau pilih gambar lembar jawaban</p>
                <p className="mt-1 text-xs text-text-muted">Maks. 10 gambar, 10MB per file, 15MB total. Pilih halaman secara berurutan.</p>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button type="button" onClick={() => cameraInputRef.current?.click()} className="flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-primary-dark">
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                  Ambil foto
                </button>
                <button type="button" onClick={() => galleryInputRef.current?.click()} className="flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border bg-white px-4 py-2.5 text-sm font-semibold text-text transition-colors hover:bg-gray-50">
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                  Pilih galeri
                </button>
              </div>
              <p className="text-[11px] text-text-muted">Di komputer, Anda juga bisa drag &amp; drop gambar ke area ini.</p>
            </div>
          )}
        </div>

        {errors.image && (
          <p className="mt-2 flex items-center gap-1 text-xs text-danger">
            <svg className="h-3.5 w-3.5 shrink-0" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
            </svg>
            {errors.image}
          </p>
        )}
      </div>

      {/* Data Siswa & Penilaian */}
      <div className="space-y-4 rounded-xl border border-border bg-surface p-4 shadow-sm sm:space-y-5 sm:p-6">
        <h2 className="flex items-center gap-2 text-base font-semibold text-text">
          <svg className="h-5 w-5 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
          Data Penilaian
        </h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-text">
              Kelas <span className="text-danger">*</span>
            </label>
            <select value={kelas} onChange={handleSelectKelas} className={inputClass(errors.kelas)}>
              <option value="">-- Pilih Kelas --</option>
              {kelasOptions.map((k) => (
                <option key={k} value={k}>{k}</option>
              ))}
            </select>
            {errors.kelas && (
              <p className="mt-1 text-xs text-danger">{errors.kelas}</p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-text">
              Mata Pelajaran <span className="text-danger">*</span>
            </label>
            <select value={mapel} onChange={(e) => setMapel(e.target.value)} disabled={!kelas} className={inputClass(errors.mapel, !kelas)}>
              <option value="">{kelas ? '-- Pilih Mapel --' : 'Pilih kelas terlebih dahulu'}</option>
              {mapelOptions.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
            {kelas && mapelOptions.length === 0 && (
              <p className="mt-1 text-xs text-warning">
                Belum ada mapel terdaftar untuk kelas {kelas}. Tambahkan di Manajemen Mata Pelajaran.
              </p>
            )}
            {errors.mapel && (
              <p className="mt-1 text-xs text-danger">{errors.mapel}</p>
            )}
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-text">
            Siswa <span className="text-danger">*</span>
          </label>
          {kelas ? (
            <>
              <select value={nis} onChange={handleSelectSiswa} disabled={nisLoading || siswaList.length === 0} className={inputClass(errors.nis, nisLoading || siswaList.length === 0)}>
                <option value="">
                  {nisLoading ? 'Memuat data...' : '-- Pilih Siswa --'}
                </option>
                {siswaList.map((s) => (
                  <option key={s.nis} value={s.nis}>
                    {s.nis} - {s.nama}
                  </option>
                ))}
              </select>
              {siswaList.length === 0 && !nisLoading && (
                <p className="mt-1 text-xs text-warning">
                  Tidak ada siswa terdaftar untuk kelas {kelas}
                </p>
              )}
            </>
          ) : (
            <div className="w-full rounded-lg border border-border bg-gray-50 px-3 py-2.5 text-sm text-text-muted">
              Pilih kelas terlebih dahulu
            </div>
          )}
          {errors.nis && (
            <p className="mt-1 text-xs text-danger">{errors.nis}</p>
          )}
        </div>

        {siswaTerpilih && (
          <div className="flex items-center gap-2 rounded-lg bg-primary-light/50 px-3 py-2 text-sm text-primary">
            <svg className="h-4 w-4 shrink-0" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z" clipRule="evenodd" />
            </svg>
            <span className="min-w-0 break-words">
              <strong>{siswaTerpilih.nama}</strong> — NIS: {siswaTerpilih.nis}
            </span>
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
        <button
          type="submit"
          disabled={loading}
          className={classNames(
            'flex min-h-11 w-full items-center justify-center rounded-xl px-6 py-3 text-sm font-semibold text-white shadow-sm transition-all duration-200 sm:w-auto',
            loading
              ? 'cursor-not-allowed bg-primary/60'
              : 'bg-primary hover:bg-primary-dark active:scale-[0.98]'
          )}
        >
          {loading ? (
            <span className="flex items-center justify-center gap-2">
              <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
              Memproses...
            </span>
          ) : (
            <span className="flex items-center justify-center gap-2">
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              Proses Penilaian
            </span>
          )}
        </button>

        {images.length > 0 && (
          <button
            type="button"
            onClick={resetForm}
            disabled={loading}
            className="min-h-11 w-full rounded-xl px-4 py-3 text-sm font-medium text-text-muted transition-all duration-150 hover:bg-gray-100 hover:text-text sm:w-auto"
          >
            Reset
          </button>
        )}
      </div>
    </form>
  )
}
