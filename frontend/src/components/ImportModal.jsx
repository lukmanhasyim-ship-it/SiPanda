import { useState, useRef, useId } from 'react'
import * as XLSX from 'xlsx'
import Modal from './Modal'

const COLUMN_MAP = {
  siswa: [
    { key: 'nis', label: 'NIS', aliases: ['NIS', 'nis', 'No Induk'] },
    { key: 'nama', label: 'Nama', aliases: ['Nama', 'nama', 'Nama_Siswa', 'Nama Siswa', 'nama_siswa'] },
    { key: 'kelas', label: 'Kelas', aliases: ['Kelas', 'kelas'] },
  ],
  rubrik: [
    { key: 'kelas', label: 'Kelas', aliases: ['Kelas', 'kelas'] },
    { key: 'mapel', label: 'Mapel', aliases: ['Mapel', 'mapel', 'Mata Pelajaran', 'Mata_Pelajaran'] },
    { key: 'aspek', label: 'Aspek Penilaian', aliases: ['Aspek_Penilaian', 'Aspek Penilaian', 'aspek_penilaian', 'aspek'] },
    { key: 'skor_4', label: 'Skor 4', aliases: ['Skor_4', 'Skor 4', 'skor_4'] },
    { key: 'skor_3', label: 'Skor 3', aliases: ['Skor_3', 'Skor 3', 'skor_3'] },
    { key: 'skor_2', label: 'Skor 2', aliases: ['Skor_2', 'Skor 2', 'skor_2'] },
    { key: 'skor_1', label: 'Skor 1', aliases: ['Skor_1', 'Skor 1', 'skor_1'] },
    { key: 'no_soal', label: 'No. Soal', aliases: ['No_Soal', 'No. Soal', 'No Soal', 'Nomor_Soal', 'Nomor Soal', 'No', 'Nomor'] },
    { key: 'kunci_jawaban', label: 'Kunci Jawaban', aliases: ['Kunci_Jawaban', 'Kunci Jawaban', 'Kunci', 'Jawaban_Benar'] },
    { key: 'tipe_soal', label: 'Tipe Soal', aliases: ['Tipe_Soal', 'Tipe Soal', 'Tipe', 'Jenis_Soal', 'Jenis Soal'] },
    { key: 'soal', label: 'Soal', aliases: ['Soal', 'soal', 'Pertanyaan', 'pertanyaan', 'Teks_Soal', 'Teks Soal'] },
  ],
}

function normalizeTipe(value) {
  const raw = String(value || '').trim().toLowerCase()
  if (['uraian', 'esai', 'essay', 'isian'].includes(raw)) return 'Uraian'
  if (['pg', 'pilihan ganda', 'pilihan_ganda', 'multiple choice'].includes(raw)) return 'PG'
  return ''
}

function isValidSoalRow(row) {
  if (!row.kelas || !row.mapel || !/^\d+$/.test(row.no_soal)) return false
  const tipe = normalizeTipe(row.tipe_soal)
  if (tipe === 'Uraian') return Boolean(row.soal)
  if (tipe === 'PG') return /^[ABCDE]$/i.test(row.kunci_jawaban)
  return /^[ABCDE]$/i.test(row.kunci_jawaban) || Boolean(row.soal)
}

function parseFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target.result)
        const workbook = XLSX.read(data, { type: 'array' })
        const sheet = workbook.Sheets[workbook.SheetNames[0]]
        const json = XLSX.utils.sheet_to_json(sheet, { defval: '' })
        resolve(json)
      } catch (err) {
        reject(new Error('Gagal membaca file: ' + err.message))
      }
    }
    reader.onerror = () => reject(new Error('Gagal membaca file'))
    reader.readAsArrayBuffer(file)
  })
}

function mapColumns(raw, type) {
  const cols = COLUMN_MAP[type]
  return raw.map((row) => {
    const mapped = {}
    for (const col of cols) {
      let val = ''
      for (const alias of col.aliases) {
        if (row[alias] !== undefined && String(row[alias]).trim()) {
          val = String(row[alias]).trim()
          break
        }
      }
      mapped[col.key] = val
    }
    return mapped
  }).filter((row) => {
    if (type === 'siswa') return row.nis && row.nama && row.kelas
    if (type === 'rubrik') {
      const rubricRow = row.kelas && row.mapel && row.aspek
      const soalRow = isValidSoalRow(row)
      return rubricRow || soalRow
    }
    return false
  })
}

export default function ImportModal({ open, type, onImport, onClose }) {
  const [mapped, setMapped] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [fileName, setFileName] = useState('')
  const fileRef = useRef(null)
  const inputId = useId()

  const label = type === 'siswa' ? 'Siswa' : 'Rubrik, Kunci & Soal'
  const columns = COLUMN_MAP[type]

  const handleFile = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setFileName(file.name)
    setError('')
    setLoading(true)
    try {
      const json = await parseFile(file)
      const results = mapColumns(json, type)
      setMapped(results)
      if (results.length === 0) {
        setError('Tidak ada data valid ditemukan. Pastikan format kolom sesuai.')
      }
    } catch (err) {
      setError(err.message)
      setMapped([])
    } finally {
      setLoading(false)
    }
  }

  const handleImport = async () => {
    if (mapped.length === 0) return
    setLoading(true)
    try {
      await onImport(mapped)
      setMapped([])
      setFileName('')
      if (fileRef.current) fileRef.current.value = ''
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleClose = () => {
    setMapped([])
    setFileName('')
    setError('')
    if (fileRef.current) fileRef.current.value = ''
    onClose()
  }

  const downloadTemplate = () => {
    const wb = XLSX.utils.book_new()
    const headerRow = [columns.map((c) => c.label)]
    if (type === 'siswa') {
      headerRow.push(['2024001', 'Contoh Nama', 'X-A'])
    } else {
      headerRow.push(['X-A', 'Matematika', 'Ketelitian', 'Sangat teliti', 'Teliti', 'Cukup', 'Kurang', '', '', '', ''])
      headerRow.push(['X-A', 'Matematika', '', '', '', '', '', '1', 'A', 'PG', 'Berapa hasil 12 x 8?'])
      headerRow.push(['X-A', 'Matematika', '', '', '', '', '', '2', '', 'Uraian', 'Jelaskan langkah menyelesaikan persamaan linear.'])
    }
    const ws = XLSX.utils.aoa_to_sheet(headerRow)
    XLSX.utils.book_append_sheet(wb, ws, 'Data')
    XLSX.writeFile(wb, `template_${type}.xlsx`)
  }

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title={`Import Data ${label}`}
      footer={(
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={handleClose}
            className="min-h-11 w-full rounded-xl px-4 py-2.5 text-sm font-medium text-text-muted transition-colors hover:bg-gray-100 hover:text-text sm:w-auto"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleImport}
            disabled={mapped.length === 0 || loading}
            className="min-h-11 w-full rounded-xl bg-primary px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-primary-dark disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
          >
            {loading ? 'Mengimport...' : `Import ${mapped.length} Baris`}
          </button>
        </div>
      )}
    >
      <div className="space-y-4">
        <div className="rounded-xl border-2 border-dashed border-border p-5 text-center transition-colors hover:border-primary">
          <input
            ref={fileRef}
            type="file"
            accept=".csv,.xlsx,.xls"
            onChange={handleFile}
            className="hidden"
            id={inputId}
          />
          <label htmlFor={inputId} className="block cursor-pointer">
            <svg className="mx-auto mb-3 h-10 w-10 text-text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
            </svg>
            <p className="mb-1 break-all text-sm font-medium text-text">
              {fileName || 'Klik untuk upload file'}
            </p>
            <p className="text-xs text-text-muted">Format: CSV atau Excel (.xlsx, .xls)</p>
          </label>
        </div>

        <div>
          <button onClick={downloadTemplate} className="inline-flex min-h-11 items-center text-xs font-medium text-primary underline-offset-2 hover:text-primary-dark hover:underline">
            Download template {label}
          </button>
        </div>

        {error && (
          <div className="rounded-lg border border-danger/20 bg-danger/10 px-4 py-3 text-sm text-danger">
            {error}
          </div>
        )}

        {loading && (
          <div className="flex items-center justify-center py-6">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary-light border-t-primary shadow-sm" />
            <span className="ml-3 text-sm text-text-muted">Memproses data...</span>
          </div>
        )}

        {mapped.length > 0 && !loading && (
          <div>
            <p className="mb-2 text-sm font-medium text-text">
              {mapped.length} baris rubrik dan/atau soal siap diimport:
            </p>
            <div className="max-h-72 overflow-auto rounded-xl border border-border">
              <table className="w-full min-w-[44rem] text-xs">
                <thead>
                  <tr className="border-b border-border bg-gray-50">
                    {columns.map((col) => (
                      <th key={col.key} className="whitespace-nowrap px-3 py-2 text-left font-medium uppercase tracking-wider text-text-muted">
                        {col.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {mapped.slice(0, 50).map((row, i) => (
                    <tr key={i} className="hover:bg-gray-50">
                      {columns.map((col) => (
                        <td key={col.key} className="max-w-48 truncate px-3 py-2 text-text" title={row[col.key]}>
                          {row[col.key]}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
              {mapped.length > 50 && (
                <div className="border-t border-border bg-gray-50/50 px-3 py-2 text-center text-xs text-text-muted">
                  ...dan {mapped.length - 50} data lainnya
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </Modal>
  )
}
