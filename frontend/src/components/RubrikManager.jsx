import { useState, useEffect } from 'react'
import { fetchAllRubrik, addRubrik, updateRubrik, deleteRubrik, importRubrik } from '../services/rubrikApi'
import RubrikFormModal from './RubrikFormModal'
import ImportModal from './ImportModal'
import Toast from './Toast'

export default function RubrikManager() {
  const [rubrikList, setRubrikList] = useState([])
  const [loading, setLoading] = useState(true)
  const [modalOpen, setModalOpen] = useState(false)
  const [editRubrik, setEditRubrik] = useState(null)
  const [filterKelas, setFilterKelas] = useState('')
  const [filterMapel, setFilterMapel] = useState('')
  const [toast, setToast] = useState(null)
  const [importOpen, setImportOpen] = useState(false)

  useEffect(() => {
    let active = true
    fetchAllRubrik()
      .then((data) => { if (active) setRubrikList(data) })
      .catch((err) => { if (active) setToast({ message: err.message, type: 'error' }) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  const loadData = async () => {
    try {
      setLoading(true)
      const data = await fetchAllRubrik()
      setRubrikList(data)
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
    setEditRubrik(null)
    setModalOpen(true)
  }

  const handleEdit = (rubrik) => {
    setEditRubrik(rubrik)
    setModalOpen(true)
  }

  const handleSave = async ({ kelas, mapel, aspek }) => {
    try {
      if (editRubrik) {
        await updateRubrik(editRubrik.kelas, editRubrik.mapel, { kelasBaru: kelas, mapelBaru: mapel, aspek })
        showToast(`Rubrik ${kelas} - ${mapel} berhasil diperbarui`)
      } else {
        await addRubrik({ kelas, mapel, aspek })
        showToast(`Rubrik ${kelas} - ${mapel} berhasil ditambahkan`)
      }
      setModalOpen(false)
      loadData()
    } catch (err) {
      showToast(err.message, 'error')
    }
  }

  const handleDelete = async (rubrik) => {
    if (!window.confirm(`Hapus rubrik untuk ${rubrik.kelas} - ${rubrik.mapel}?`)) return
    try {
      await deleteRubrik(rubrik.kelas, rubrik.mapel)
      showToast(`Rubrik ${rubrik.kelas} - ${rubrik.mapel} berhasil dihapus`)
      loadData()
    } catch (err) {
      showToast(err.message, 'error')
    }
  }

  const filteredList = rubrikList.filter((r) => {
    if (filterKelas && r.kelas !== filterKelas) return false
    if (filterMapel && r.mapel !== filterMapel) return false
    return true
  })

  const kelasOptions = [...new Set(rubrikList.map((r) => r.kelas))].sort()
  const mapelOptions = [...new Set(
    rubrikList
      .filter((r) => !filterKelas || r.kelas === filterKelas)
      .map((r) => r.mapel)
  )].sort()

  const handleFilterKelasChange = (value) => {
    setFilterKelas(value)
    if (!filterMapel) return
    const available = rubrikList.some((r) => (!value || r.kelas === value) && r.mapel === filterMapel)
    if (!available) setFilterMapel('')
  }

  return (
    <div className="mx-auto max-w-4xl space-y-4 sm:space-y-5">
      <Toast message={toast?.message} type={toast?.type} onClose={() => setToast(null)} />

      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-text">
            <svg className="h-5 w-5 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
            </svg>
            Manajemen Rubrik
          </h2>
          <p className="mt-0.5 text-xs text-text-muted">
            {rubrikList.length} rubrik tersedia
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
          <button
            onClick={() => setImportOpen(true)}
            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-border px-3 py-2 text-sm font-medium text-text transition-colors hover:bg-gray-50"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
            </svg>
            Import
          </button>
          <button
            onClick={handleAdd}
            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-primary-dark"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Tambah Rubrik
          </button>
        </div>
      </div>

      {/* Filter */}
      {rubrikList.length > 0 && (
        <div className="grid grid-cols-2 gap-2 border-y border-border py-3 sm:flex sm:flex-wrap sm:items-center sm:gap-3">
          <select
            value={filterKelas}
            onChange={(e) => handleFilterKelasChange(e.target.value)}
            aria-label="Filter kelas"
            className="min-h-11 w-full rounded-lg border border-border bg-white px-3 py-2 text-sm text-text sm:w-auto"
          >
            <option value="">Semua Kelas</option>
            {kelasOptions.map((k) => (
              <option key={k} value={k}>{k}</option>
            ))}
          </select>
          <select
            value={filterMapel}
            onChange={(e) => setFilterMapel(e.target.value)}
            aria-label="Filter mata pelajaran"
            className="min-h-11 w-full rounded-lg border border-border bg-white px-3 py-2 text-sm text-text sm:w-auto"
          >
            <option value="">Semua Mapel</option>
            {mapelOptions.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
          {(filterKelas || filterMapel) && (
            <button
              onClick={() => { setFilterKelas(''); setFilterMapel('') }}
              className="col-span-2 min-h-11 rounded-lg border border-border px-3 py-2 text-xs text-text-muted transition-colors hover:bg-gray-50 hover:text-text sm:col-span-1 sm:w-auto"
            >
              Hapus Filter
            </button>
          )}
          <span className="col-span-2 self-center text-xs tabular-nums text-text-muted sm:col-span-1 sm:ml-auto">
            {filteredList.length} dari {rubrikList.length} rubrik
          </span>
        </div>
      )}

      {/* Content */}
      {loading ? (
        <div className="rounded-xl border border-border bg-surface p-10 text-center shadow-sm">
          <div className="flex flex-col items-center justify-center">
            <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary-light border-t-primary shadow-sm" />
            <p className="mt-3 text-sm text-text-muted">Memuat rubrik...</p>
          </div>
        </div>
      ) : filteredList.length === 0 ? (
        <div className="rounded-xl border border-border bg-surface p-10 text-center shadow-sm">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-gray-100">
            <svg className="h-8 w-8 text-text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
            </svg>
          </div>
          <h3 className="text-sm font-semibold text-text">Belum ada rubrik</h3>
          <p className="mt-1 text-xs text-text-muted">
            {rubrikList.length === 0
              ? 'Klik "Tambah Rubrik" untuk membuat rubrik penilaian pertama'
              : 'Tidak ada rubrik yang sesuai filter'}
          </p>
        </div>
      ) : (
        <div className="grid gap-3 sm:gap-4">
          {filteredList.map((rubrik) => (
            <div
              key={rubrik.kelas + '-' + rubrik.mapel}
              className="rounded-xl border border-border bg-surface shadow-sm transition-shadow duration-150 hover:shadow-md"
            >
              <div className="p-4 sm:p-5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex max-w-full items-center truncate rounded-full bg-primary-light px-2.5 py-0.5 text-xs font-medium text-primary">
                        {rubrik.kelas}
                      </span>
                      <span className="inline-flex max-w-full items-center truncate rounded-full bg-accent-light px-2.5 py-0.5 text-xs font-medium text-accent">
                        {rubrik.mapel}
                      </span>
                    </div>
                    <p className="text-xs text-text-muted">
                      {rubrik.aspek.length} aspek penilaian
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      onClick={() => handleEdit(rubrik)}
                      className="flex h-11 w-11 items-center justify-center rounded-lg text-text-muted transition-colors hover:bg-primary-light/50 hover:text-primary"
                      title="Edit rubrik"
                      aria-label={`Edit rubrik ${rubrik.kelas} ${rubrik.mapel}`}
                    >
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                      </svg>
                    </button>
                    <button
                      onClick={() => handleDelete(rubrik)}
                      className="flex h-11 w-11 items-center justify-center rounded-lg text-text-muted transition-colors hover:bg-danger-light/50 hover:text-danger"
                      title="Hapus rubrik"
                      aria-label={`Hapus rubrik ${rubrik.kelas} ${rubrik.mapel}`}
                    >
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                  </div>
                </div>

                {/* Aspek list */}
                <div className="mt-3 space-y-2 sm:mt-4">
                  {rubrik.aspek.map((aspek, idx) => (
                    <div key={idx} className="rounded-lg border border-border p-3 transition-colors hover:bg-gray-50">
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <span className="text-sm font-medium text-text">{aspek.nama}</span>
                      </div>
                      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-4">
                        {[4, 3, 2, 1].map((skor) => (
                          <div key={skor} className="text-xs leading-relaxed">
                            <span className="font-medium text-text-muted">Skor {skor}: </span>
                            <span className="text-text">{aspek[`skor_${skor}`]}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal */}
      <RubrikFormModal
        key={modalOpen ? (editRubrik ? `${editRubrik.kelas}|${editRubrik.mapel}` : 'new') : 'closed'}
        open={modalOpen}
        rubrik={editRubrik}
        onSave={handleSave}
        onClose={() => setModalOpen(false)}
      />

      <ImportModal
        open={importOpen}
        type="rubrik"
        onImport={async (rows) => {
          const result = await importRubrik(rows)
          showToast(`${result.rubrikImported} rubrik esai dan ${result.soalImported} soal berhasil diimport`)
          setImportOpen(false)
          loadData()
        }}
        onClose={() => setImportOpen(false)}
      />
    </div>
  )
}
