import { useState, useEffect, useCallback, useMemo } from 'react'
import { fetchAllMapelEntries, addMapel, deleteMapel } from '../services/mapelApi'
import { fetchAllKelas } from '../services/kelasApi'
import Toast from './Toast'

function kelasLabel(kelas) {
  return kelas ? kelas : 'Semua kelas'
}

export default function MapelManager() {
  const [mapelEntries, setMapelEntries] = useState([])
  const [kelasOptions, setKelasOptions] = useState([])
  const [loading, setLoading] = useState(true)
  const [newKelas, setNewKelas] = useState('')
  const [newMapel, setNewMapel] = useState('')
  const [filterKelas, setFilterKelas] = useState('__all__')
  const [toast, setToast] = useState(null)

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type })
    setTimeout(() => setToast(null), 3000)
  }, [])

  const loadData = useCallback(async () => {
    try {
      setLoading(true)
      const [entries, kelasList] = await Promise.all([
        fetchAllMapelEntries(),
        fetchAllKelas(),
      ])
      setMapelEntries(entries)
      setKelasOptions(kelasList)
    } catch (err) {
      showToast(err.message, 'error')
    } finally {
      setLoading(false)
    }
  }, [showToast])

  useEffect(() => {
    let active = true
    Promise.all([
      fetchAllMapelEntries(),
      fetchAllKelas(),
    ])
      .then(([entries, kelasList]) => {
        if (!active) return
        setMapelEntries(entries)
        setKelasOptions(kelasList)
      })
      .catch((err) => { if (active) showToast(err.message, 'error') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [showToast])

  const filteredEntries = useMemo(() => {
    if (filterKelas === '__all__') return mapelEntries
    if (filterKelas === '__global__') return mapelEntries.filter((entry) => !entry.kelas)
    return mapelEntries.filter((entry) => entry.kelas === filterKelas)
  }, [mapelEntries, filterKelas])

  const handleAdd = async () => {
    const mapelName = newMapel.trim()
    if (!mapelName) return
    try {
      await addMapel(mapelName, newKelas)
      showToast(`Mapel ${mapelName} (${kelasLabel(newKelas)}) berhasil ditambahkan`)
      setNewMapel('')
      loadData()
    } catch (err) {
      showToast(err.message, 'error')
    }
  }

  const handleDelete = async (entry) => {
    const label = `${entry.mapel} (${kelasLabel(entry.kelas)})`
    if (!window.confirm(`Hapus mapel ${label}?`)) return
    try {
      await deleteMapel(entry.mapel, entry.kelas)
      showToast(`Mapel ${label} berhasil dihapus`)
      loadData()
    } catch (err) {
      showToast(err.message, 'error')
    }
  }

  const selectClass = 'min-h-11 w-full rounded-lg border border-border bg-white px-3 py-2.5 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary/20'

  return (
    <div className="mx-auto max-w-3xl space-y-4 sm:space-y-5">
      <Toast message={toast?.message} type={toast?.type} onClose={() => setToast(null)} />

      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-base font-semibold text-text">
          <svg className="h-5 w-5 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
          </svg>
          Manajemen Mata Pelajaran
        </h2>
      </div>

      <div className="rounded-lg border border-border bg-surface p-4 shadow-sm">
        <p className="mb-3 text-xs text-text-muted">
          Mapel dengan kelas <strong>Semua kelas</strong> berlaku untuk seluruh kelas. Mapel berkelas hanya muncul pada kelas tersebut saat penilaian.
        </p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_auto] sm:gap-3">
          <select value={newKelas} onChange={(e) => setNewKelas(e.target.value)} className={selectClass}>
            <option value="">Semua kelas (global)</option>
            {kelasOptions.map((kelas) => (
              <option key={kelas} value={kelas}>{kelas}</option>
            ))}
          </select>
          <input
            type="text"
            value={newMapel}
            onChange={(e) => setNewMapel(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
            placeholder="Nama mapel baru..."
            className="min-h-11 w-full rounded-lg border border-border px-3 py-2.5 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary/20"
          />
          <button
            onClick={handleAdd}
            disabled={!newMapel.trim()}
            className="min-h-11 w-full rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-primary-dark disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
          >
            Tambah
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
        <h3 className="text-sm font-semibold text-text">Daftar mapel</h3>
        <label className="flex items-center gap-2 text-xs text-text-muted">
          <span className="shrink-0">Filter kelas</span>
          <select value={filterKelas} onChange={(e) => setFilterKelas(e.target.value)} className="min-h-11 flex-1 rounded-md border border-border bg-white px-2.5 py-1.5 text-xs text-text sm:flex-none">
            <option value="__all__">Semua kelas</option>
            <option value="__global__">Global (semua kelas)</option>
            {kelasOptions.map((kelas) => (
              <option key={kelas} value={kelas}>{kelas}</option>
            ))}
          </select>
        </label>
      </div>

      {loading ? (
        <div className="py-10 text-center text-sm text-text-muted">Memuat data...</div>
      ) : filteredEntries.length === 0 ? (
        <div className="py-10 text-center text-sm text-text-muted">
          {mapelEntries.length === 0 ? 'Belum ada mapel' : 'Tidak ada mapel pada filter ini'}
        </div>
      ) : (
        <>
          {/* Mobile cards */}
          <div className="overflow-hidden rounded-xl border border-border bg-surface shadow-sm md:hidden">
            <ul className="divide-y divide-border">
              {filteredEntries.map((entry, i) => (
                <li key={`${entry.kelas}|${entry.mapel}`} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-text-muted">{i + 1}.</span>
                      <p className="truncate text-sm font-semibold text-text">{entry.mapel}</p>
                    </div>
                    {entry.kelas ? (
                      <span className="mt-1 inline-flex items-center rounded-full bg-primary-light px-2 py-0.5 text-xs font-medium text-primary">{entry.kelas}</span>
                    ) : (
                      <span className="mt-1 inline-flex items-center rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-text-muted">Semua kelas</span>
                    )}
                  </div>
                  <button onClick={() => handleDelete(entry)} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-text-muted transition-colors hover:bg-danger-light/50 hover:text-danger" title="Hapus" aria-label={`Hapus ${entry.mapel}`}>
                    <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                  </button>
                </li>
              ))}
            </ul>
            <div className="border-t border-border bg-gray-50/50 px-4 py-3 text-right text-xs text-text-muted">
              Total: {filteredEntries.length} mapel
            </div>
          </div>

          {/* Desktop table */}
          <div className="hidden overflow-hidden rounded-xl border border-border bg-surface shadow-sm md:block">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-gray-50/50">
                    <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-text-muted">No</th>
                    <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-text-muted">Kelas</th>
                    <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-text-muted">Nama Mapel</th>
                    <th className="px-4 py-3 text-right text-xs font-medium uppercase tracking-wider text-text-muted">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredEntries.map((entry, i) => (
                    <tr key={`${entry.kelas}|${entry.mapel}`} className="hover:bg-gray-50">
                      <td className="px-4 py-3 text-xs text-text-muted">{i + 1}</td>
                      <td className="px-4 py-3">
                        {entry.kelas ? (
                          <span className="inline-flex items-center rounded-full bg-primary-light px-2 py-0.5 text-xs font-medium text-primary">{entry.kelas}</span>
                        ) : (
                          <span className="inline-flex items-center rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-text-muted">Semua kelas</span>
                        )}
                      </td>
                      <td className="px-4 py-3 font-medium text-text">{entry.mapel}</td>
                      <td className="px-4 py-3 text-right">
                        <button onClick={() => handleDelete(entry)} className="rounded-lg p-1.5 text-text-muted transition-colors hover:bg-danger-light/50 hover:text-danger" title="Hapus">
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
              Total: {filteredEntries.length} mapel
            </div>
          </div>
        </>
      )}
    </div>
  )
}
