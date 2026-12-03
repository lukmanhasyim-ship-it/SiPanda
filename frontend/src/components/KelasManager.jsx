import { useState, useEffect, useCallback } from 'react'
import { fetchAllKelas, addKelas, deleteKelas } from '../services/kelasApi'
import Toast from './Toast'

export default function KelasManager() {
  const [kelasList, setKelasList] = useState([])
  const [loading, setLoading] = useState(true)
  const [newKelas, setNewKelas] = useState('')
  const [toast, setToast] = useState(null)

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type })
    setTimeout(() => setToast(null), 3000)
  }, [])

  const loadData = useCallback(async () => {
    try {
      setLoading(true)
      const data = await fetchAllKelas()
      setKelasList(data)
    } catch (err) {
      showToast(err.message, 'error')
    } finally {
      setLoading(false)
    }
  }, [showToast])

  useEffect(() => {
    let active = true
    fetchAllKelas()
      .then((data) => { if (active) setKelasList(data) })
      .catch((err) => { if (active) showToast(err.message, 'error') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [showToast])

  const handleAdd = async () => {
    if (!newKelas.trim()) return
    try {
      await addKelas(newKelas.trim())
      showToast(`Kelas ${newKelas.trim()} berhasil ditambahkan`)
      setNewKelas('')
      loadData()
    } catch (err) {
      showToast(err.message, 'error')
    }
  }

  const handleDelete = async (kelas) => {
    if (!window.confirm(`Hapus kelas ${kelas}?`)) return
    try {
      await deleteKelas(kelas)
      showToast(`Kelas ${kelas} berhasil dihapus`)
      loadData()
    } catch (err) {
      showToast(err.message, 'error')
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4 sm:space-y-5">
      <Toast message={toast?.message} type={toast?.type} onClose={() => setToast(null)} />

      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-base font-semibold text-text">
          <svg className="h-5 w-5 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
          </svg>
          Manajemen Kelas
        </h2>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          type="text"
          value={newKelas}
          onChange={(e) => setNewKelas(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
          placeholder="Nama kelas baru..."
          className="min-h-11 flex-1 rounded-lg border border-border px-3 py-2.5 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary/20"
        />
        <button
          onClick={handleAdd}
          disabled={!newKelas.trim()}
          className="min-h-11 w-full rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-primary-dark disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
        >
          Tambah
        </button>
      </div>

      {loading ? (
        <div className="py-10 text-center text-sm text-text-muted">Memuat data...</div>
      ) : kelasList.length === 0 ? (
        <div className="py-10 text-center text-sm text-text-muted">Belum ada kelas</div>
      ) : (
        <>
          {/* Mobile cards */}
          <div className="overflow-hidden rounded-xl border border-border bg-surface shadow-sm md:hidden">
            <ul className="divide-y divide-border">
              {kelasList.map((k, i) => (
                <li key={k} className="flex items-center justify-between gap-3 px-4 py-2.5">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gray-100 text-xs font-medium text-text-muted">{i + 1}</span>
                    <span className="truncate text-sm font-medium text-text">{k}</span>
                  </div>
                  <button onClick={() => handleDelete(k)} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-text-muted transition-colors hover:bg-danger-light/50 hover:text-danger" title="Hapus" aria-label={`Hapus kelas ${k}`}>
                    <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                  </button>
                </li>
              ))}
            </ul>
            <div className="border-t border-border bg-gray-50/50 px-4 py-3 text-right text-xs text-text-muted">
              Total: {kelasList.length} kelas
            </div>
          </div>

          {/* Desktop table */}
          <div className="hidden overflow-hidden rounded-xl border border-border bg-surface shadow-sm md:block">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-gray-50/50">
                    <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-text-muted">No</th>
                    <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-text-muted">Nama Kelas</th>
                    <th className="px-4 py-3 text-right text-xs font-medium uppercase tracking-wider text-text-muted">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {kelasList.map((k, i) => (
                    <tr key={k} className="hover:bg-gray-50">
                      <td className="px-4 py-3 text-xs text-text-muted">{i + 1}</td>
                      <td className="px-4 py-3 font-medium text-text">{k}</td>
                      <td className="px-4 py-3 text-right">
                        <button onClick={() => handleDelete(k)} className="rounded-lg p-1.5 text-text-muted transition-colors hover:bg-danger-light/50 hover:text-danger" title="Hapus">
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
              Total: {kelasList.length} kelas
            </div>
          </div>
        </>
      )}
    </div>
  )
}
