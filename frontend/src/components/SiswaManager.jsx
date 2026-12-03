import { useState, useEffect } from 'react'
import { fetchAllSiswa, addSiswa, updateSiswa, deleteSiswa, importSiswa } from '../services/siswaApi'
import SiswaFormModal from './SiswaFormModal'
import ImportModal from './ImportModal'
import Toast from './Toast'

export default function SiswaManager() {
  const [siswaList, setSiswaList] = useState([])
  const [loading, setLoading] = useState(true)
  const [modalOpen, setModalOpen] = useState(false)
  const [editSiswa, setEditSiswa] = useState(null)
  const [filterKelas, setFilterKelas] = useState('')
  const [search, setSearch] = useState('')
  const [toast, setToast] = useState(null)
  const [importOpen, setImportOpen] = useState(false)

  useEffect(() => {
    let active = true
    fetchAllSiswa()
      .then((data) => { if (active) setSiswaList(data) })
      .catch((err) => { if (active) setToast({ message: err.message, type: 'error' }) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  const loadData = async () => {
    try {
      setLoading(true)
      const data = await fetchAllSiswa()
      setSiswaList(data)
    } catch (err) {
      showToast(err.message, 'error')
    } finally {
      setLoading(false)
    }
  }

  const showToast = (message, type = 'success') => {
    setToast({ message, type })
    setTimeout(() => setToast(null), 3000)
  }

  const handleAdd = () => {
    setEditSiswa(null)
    setModalOpen(true)
  }

  const handleEdit = (siswa) => {
    setEditSiswa(siswa)
    setModalOpen(true)
  }

  const handleSave = async ({ nis, nama, kelas }) => {
    try {
      if (editSiswa) {
        await updateSiswa(editSiswa.nis, { nama, kelas })
        showToast(`Data ${nama} berhasil diperbarui`)
      } else {
        await addSiswa({ nis, nama, kelas })
        showToast(`Siswa ${nama} berhasil ditambahkan`)
      }
      setModalOpen(false)
      loadData()
    } catch (err) {
      showToast(err.message, 'error')
    }
  }

  const handleDelete = async (siswa) => {
    if (!window.confirm(`Hapus siswa ${siswa.nama} (NIS: ${siswa.nis})?`)) return
    try {
      await deleteSiswa(siswa.nis)
      showToast(`Siswa ${siswa.nama} berhasil dihapus`)
      loadData()
    } catch (err) {
      showToast(err.message, 'error')
    }
  }

  const filtered = siswaList.filter((s) => {
    if (filterKelas && s.kelas !== filterKelas) return false
    if (search) {
      const q = search.toLowerCase()
      if (!s.nis.toLowerCase().includes(q) && !s.nama.toLowerCase().includes(q)) return false
    }
    return true
  })

  const kelasOptions = [...new Set(siswaList.map((s) => s.kelas))].sort()

  return (
    <div className="mx-auto max-w-4xl space-y-4 sm:space-y-5">
      <Toast message={toast?.message} type={toast?.type} onClose={() => setToast(null)} />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-text">
            <svg className="h-5 w-5 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197m13.5-9a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0z" />
            </svg>
            Manajemen Siswa
          </h2>
          <p className="mt-0.5 text-xs text-text-muted">
            {siswaList.length} siswa terdaftar
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button onClick={() => setImportOpen(true)} className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-border px-3 py-2 text-sm font-medium text-text transition-colors hover:bg-gray-50">
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
            </svg>
            Import
          </button>
          <button onClick={handleAdd} className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-primary-dark">
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Tambah Siswa
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <div className="relative min-w-0 flex-1 sm:min-w-50">
          <svg className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari NIS atau nama..."
            className="min-h-11 w-full rounded-lg border border-border py-2 pl-9 pr-3 text-sm outline-none transition-colors focus:border-primary focus:ring-1 focus:ring-primary/20"
          />
        </div>
        <select value={filterKelas} onChange={(e) => setFilterKelas(e.target.value)} className="min-h-11 w-full rounded-lg border border-border bg-white px-3 py-2 text-sm sm:w-auto">
          <option value="">Semua Kelas</option>
          {kelasOptions.map((k) => <option key={k} value={k}>{k}</option>)}
        </select>
        {(filterKelas || search) && (
          <button onClick={() => { setFilterKelas(''); setSearch('') }} className="min-h-11 w-full rounded-lg border border-border px-3 py-2 text-xs text-text-muted transition-colors hover:bg-gray-50 hover:text-text sm:w-auto">
            Hapus Filter
          </button>
        )}
      </div>

      {loading ? (
        <div className="rounded-xl border border-border bg-surface p-10 text-center shadow-sm">
          <div className="flex flex-col items-center justify-center">
            <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary-light border-t-primary shadow-sm" />
            <p className="mt-3 text-sm text-text-muted">Memuat data siswa...</p>
          </div>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-border bg-surface p-10 text-center shadow-sm">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-gray-100">
            <svg className="h-8 w-8 text-text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          </div>
          <h3 className="text-sm font-semibold text-text">
            {siswaList.length === 0 ? 'Belum ada siswa' : 'Tidak ada siswa yang sesuai'}
          </h3>
          <p className="mt-1 text-xs text-text-muted">
            {siswaList.length === 0 ? 'Klik "Tambah Siswa" untuk mendaftarkan siswa pertama' : 'Coba ubah kata kunci pencarian'}
          </p>
        </div>
      ) : (
        <>
          {/* Mobile cards */}
          <div className="overflow-hidden rounded-xl border border-border bg-surface shadow-sm md:hidden">
            <ul className="divide-y divide-border">
              {filtered.map((siswa) => (
                <li key={siswa.nis} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-text">{siswa.nama}</p>
                      <p className="mt-0.5 font-mono text-xs text-text-muted">{siswa.nis}</p>
                      <span className="mt-1.5 inline-flex items-center rounded-full bg-primary-light px-2 py-0.5 text-xs font-medium text-primary">
                        {siswa.kelas}
                      </span>
                      <div className="mt-2">
                        {siswa.email ? (
                          <>
                            <span className="inline-flex items-center gap-1 rounded-full bg-secondary-light px-2 py-0.5 text-xs font-medium text-secondary">
                              <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                              </svg>
                              Terdaftar
                            </span>
                            <p className="mt-1 break-all text-xs text-text-muted">{siswa.email}</p>
                          </>
                        ) : (
                          <span className="text-xs text-text-muted">Email belum terdaftar</span>
                        )}
                      </div>
                    </div>
                    <div className="flex shrink-0 gap-1">
                      <button onClick={() => handleEdit(siswa)} className="flex h-11 w-11 items-center justify-center rounded-lg text-text-muted transition-colors hover:bg-primary-light/50 hover:text-primary" title="Edit" aria-label={`Edit ${siswa.nama}`}>
                        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                        </svg>
                      </button>
                      <button onClick={() => handleDelete(siswa)} className="flex h-11 w-11 items-center justify-center rounded-lg text-text-muted transition-colors hover:bg-danger-light/50 hover:text-danger" title="Hapus" aria-label={`Hapus ${siswa.nama}`}>
                        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            <div className="border-t border-border bg-gray-50/50 px-4 py-3 text-right text-xs text-text-muted">
              Menampilkan {filtered.length} dari {siswaList.length} siswa
            </div>
          </div>

          {/* Desktop table */}
          <div className="hidden overflow-hidden rounded-xl border border-border bg-surface shadow-sm md:block">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-gray-50/50">
                    <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-text-muted">NIS</th>
                    <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-text-muted">Nama Siswa</th>
                    <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-text-muted">Kelas</th>
                    <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-text-muted">Email Google</th>
                    <th className="px-4 py-3 text-right text-xs font-medium uppercase tracking-wider text-text-muted">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filtered.map((siswa) => (
                    <tr key={siswa.nis} className="transition-colors hover:bg-gray-50">
                      <td className="px-4 py-3 font-mono text-xs text-text">{siswa.nis}</td>
                      <td className="px-4 py-3 text-sm font-medium text-text">{siswa.nama}</td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center rounded-full bg-primary-light px-2 py-0.5 text-xs font-medium text-primary">
                          {siswa.kelas}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {siswa.email ? (
                          <div className="space-y-1">
                            <span className="inline-flex items-center gap-1 rounded-full bg-secondary-light px-2 py-0.5 text-xs font-medium text-secondary">
                              <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                              </svg>
                              Terdaftar
                            </span>
                            <p className="text-xs text-text-muted">{siswa.email}</p>
                          </div>
                        ) : (
                          <span className="text-xs text-text-muted">Belum terdaftar</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button onClick={() => handleEdit(siswa)} className="rounded-lg p-1.5 text-text-muted transition-colors hover:bg-primary-light/50 hover:text-primary" title="Edit">
                          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                          </svg>
                        </button>
                        <button onClick={() => handleDelete(siswa)} className="rounded-lg p-1.5 text-text-muted transition-colors hover:bg-danger-light/50 hover:text-danger" title="Hapus">
                          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="border-t border-border bg-gray-50/50 px-4 py-3 text-right text-xs text-text-muted">
              Menampilkan {filtered.length} dari {siswaList.length} siswa
            </div>
          </div>
        </>
      )}

      <SiswaFormModal
        key={modalOpen ? (editSiswa ? editSiswa.nis : 'new') : 'closed'}
        open={modalOpen}
        siswa={editSiswa}
        onSave={handleSave}
        onClose={() => setModalOpen(false)}
      />

      <ImportModal
        open={importOpen}
        type="siswa"
        onImport={async (rows) => {
          await importSiswa(rows)
          showToast(`${rows.length} siswa berhasil diimport`)
          setImportOpen(false)
          loadData()
        }}
        onClose={() => setImportOpen(false)}
      />
    </div>
  )
}
