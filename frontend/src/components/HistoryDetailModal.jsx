import Modal from './Modal'

function classNames(...classes) {
  return classes.filter(Boolean).join(' ')
}

function formatDate(ts) {
  try {
    return new Date(ts).toLocaleString('id-ID', {
      year: 'numeric', month: 'long', day: 'numeric',
      hour: '2-digit', minute: '2-digit',
    })
  } catch {
    return ts
  }
}

export default function HistoryDetailModal({ data, onClose }) {
  if (!data) return null

  const persentase = Math.round((data.totalSkor / data.totalMaks) * 100)
  let skorAnalitik = []
  if (typeof data.skorAnalitik === 'string') {
    try { skorAnalitik = JSON.parse(data.skorAnalitik) } catch { skorAnalitik = [] }
  } else if (Array.isArray(data.skorAnalitik)) {
    skorAnalitik = data.skorAnalitik
  }

  return (
    <Modal
      open={Boolean(data)}
      onClose={onClose}
      title="Detail Penilaian"
      footer={(
        <div className="flex justify-end">
          <button
            onClick={onClose}
            className="min-h-11 w-full rounded-xl px-4 py-2.5 text-sm font-medium text-text-muted transition-colors hover:bg-gray-100 hover:text-text sm:w-auto"
          >
            Tutup
          </button>
        </div>
      )}
    >
      <div className="space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate text-lg font-semibold text-text">{data.namaSiswa}</h3>
            <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-text-muted">
              <span>NIS: {data.nis}</span>
              <span>{data.kelas}</span>
              <span>{data.mapel}</span>
            </div>
            <p className="mt-1 text-xs text-text-muted">{formatDate(data.timestamp)}</p>
          </div>
          <div className="shrink-0 text-center">
            <div className={classNames(
              'flex h-16 w-16 items-center justify-center rounded-full text-lg font-bold',
              persentase >= 75 ? 'bg-secondary-light text-secondary' :
              persentase >= 50 ? 'bg-warning-light text-warning' :
              'bg-danger-light text-danger'
            )}>
              {persentase}%
            </div>
            <p className="mt-1 text-xs text-text-muted">{data.totalSkor}/{data.totalMaks}</p>
          </div>
        </div>

        <div className="rounded-xl bg-gray-50 p-4">
          <div className="mb-2 flex items-center justify-between">
            <h4 className="text-sm font-semibold text-text">Progress Skor</h4>
            <span className="text-xs text-text-muted">{persentase}%</span>
          </div>
          <div className="h-2.5 rounded-full border border-border bg-white">
            <div className={classNames(
              'h-2.5 rounded-full transition-all',
              persentase >= 75 ? 'bg-secondary' :
              persentase >= 50 ? 'bg-warning' :
              'bg-danger'
            )} style={{ width: `${persentase}%` }} />
          </div>
        </div>

        {data.soal && (
          <div>
            <h4 className="mb-2 text-sm font-semibold text-text">Soal yang Dinilai</h4>
            <div className="rounded-xl border border-border bg-gray-50 p-4">
              <p className="whitespace-pre-wrap break-words text-xs leading-relaxed text-text">{data.soal}</p>
            </div>
          </div>
        )}

        {skorAnalitik.length > 0 && (
          <div>
            <h4 className="mb-3 text-sm font-semibold text-text">Skor Analitik</h4>
            <div className="space-y-3">
              {skorAnalitik.map((aspek, idx) => (
                <div key={idx} className="rounded-xl border border-border p-4 transition-colors hover:bg-gray-50">
                  <div className="mb-2 flex items-start justify-between gap-2">
                    <span className="min-w-0 break-words text-sm font-medium text-text">{aspek.aspek || aspek.nama || `Aspek #${idx + 1}`}</span>
                    <span className={classNames(
                      'inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold',
                      aspek.skor >= 4 ? 'bg-secondary-light text-secondary' :
                      aspek.skor >= 3 ? 'bg-primary-light text-primary' :
                      aspek.skor >= 2 ? 'bg-warning-light text-warning' :
                      'bg-danger-light text-danger'
                    )}>
                      {aspek.skor}/{aspek.skorMaks || 4}
                    </span>
                  </div>
                  {aspek.deskriptor && (
                    <p className="mb-2 break-words text-xs italic text-text-muted">"{aspek.deskriptor}"</p>
                  )}
                  {aspek.feedback && (
                    <p className="break-words text-xs text-text">{aspek.feedback}</p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {data.feedbackAI && (
          <div>
            <h4 className="mb-2 text-sm font-semibold text-text">Feedback</h4>
            <div className="rounded-xl border border-primary/20 bg-primary-light/30 p-4">
              <p className="whitespace-pre-wrap break-words text-sm text-text">{data.feedbackAI}</p>
            </div>
          </div>
        )}

        {data.rekomendasi && (
          <div>
            <h4 className="mb-2 text-sm font-semibold text-text">Rekomendasi</h4>
            <div className="rounded-xl border border-accent/20 bg-accent-light/30 p-4">
              <p className="whitespace-pre-wrap break-words text-sm text-text">{data.rekomendasi}</p>
            </div>
          </div>
        )}

        {data.hasilOCR && (
          <div>
            <h4 className="mb-2 text-sm font-semibold text-text">Hasil OCR</h4>
            <div className="rounded-xl border border-border bg-gray-50 p-4">
              <p className="whitespace-pre-wrap break-words font-mono text-xs leading-relaxed text-text">
                {data.hasilOCR}
              </p>
            </div>
          </div>
        )}
      </div>
    </Modal>
  )
}
