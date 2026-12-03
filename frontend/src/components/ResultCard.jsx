function classNames(...classes) {
  return classes.filter(Boolean).join(' ')
}

function getSkorColor(skor, maks) {
  const ratio = skor / maks
  if (ratio >= 0.75) return 'bg-secondary text-white'
  if (ratio >= 0.5) return 'bg-warning text-white'
  return 'bg-danger text-white'
}

function getSkorBg(skor, maks) {
  const ratio = skor / maks
  if (ratio >= 0.75) return 'bg-secondary-light border-secondary/30'
  if (ratio >= 0.5) return 'bg-warning-light border-warning/30'
  return 'bg-danger-light border-danger/30'
}

export default function ResultCard({ data, onReset }) {
  if (!data) return null

  const {
    namaSiswa,
    nis,
    kelas,
    mapel,
    timestamp,
    hasilOCR,
    skorAnalitik = [],
    totalSkor = 0,
    totalMaks = 0,
    feedbackAI,
    rekomendasi,
    soal,
  } = data

  const persentase = totalMaks > 0 ? Math.round((totalSkor / totalMaks) * 100) : 0

  const getGrade = (pct) => {
    if (pct >= 85) return { label: 'Sangat Baik', color: 'text-secondary' }
    if (pct >= 70) return { label: 'Baik', color: 'text-primary' }
    if (pct >= 55) return { label: 'Cukup', color: 'text-warning' }
    return { label: 'Kurang', color: 'text-danger' }
  }

  const grade = getGrade(persentase)

  return (
    <div className="mx-auto max-w-2xl space-y-4 sm:space-y-5">
      {/* Header Hasil */}
      <div className="rounded-xl border border-border bg-surface p-4 shadow-sm sm:p-6">
        <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-2">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-secondary-light">
              <svg className="h-5 w-5 text-secondary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <h2 className="text-base font-semibold text-text">Hasil Penilaian</h2>
          </div>
          <span className="break-words text-xs text-text-muted sm:text-right">
            {new Date(timestamp).toLocaleString('id-ID')}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <InfoItem label="Nama" value={namaSiswa} />
          <InfoItem label="NIS" value={nis} />
          <InfoItem label="Kelas" value={kelas} />
          <InfoItem label="Mapel" value={mapel} />
        </div>
      </div>

      {/* Skor Total */}
      <div className="rounded-xl border border-border bg-surface p-4 text-center shadow-sm sm:p-6">
        <div className="mb-3 inline-flex h-20 w-20 items-center justify-center rounded-full border-4 border-secondary/20 sm:h-24 sm:w-24">
          <span className={classNames('text-3xl font-bold', grade.color)}>
            {persentase}
            <span className="text-sm font-normal">%</span>
          </span>
        </div>
        <p className={classNames('text-sm font-semibold', grade.color)}>{grade.label}</p>
        <p className="mt-1 text-xs text-text-muted">
          {totalSkor} / {totalMaks} poin
        </p>
      </div>

      {/* Soal yang Dinilai */}
      {soal && (
        <div className="rounded-xl border border-border bg-surface p-4 shadow-sm sm:p-6">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-text">
            <svg className="h-4 w-4 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            Soal yang Dinilai
          </h3>
          <pre className="max-h-72 overflow-auto overscroll-contain whitespace-pre-wrap break-words rounded-lg border border-border bg-gray-50 p-3 font-sans text-xs leading-relaxed text-text-muted">
            {soal}
          </pre>
        </div>
      )}

      {/* Skor Analitik */}
      <div className="space-y-4 rounded-xl border border-border bg-surface p-4 shadow-sm sm:p-6">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-text">
          <svg className="h-4 w-4 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
          </svg>
          Skor per Aspek
        </h3>

        <div className="space-y-3">
          {skorAnalitik.map((aspek, idx) => (
            <div
              key={idx}
              className={classNames(
                'rounded-lg border p-3 sm:p-4',
                getSkorBg(aspek.skor, aspek.skorMaks)
              )}
            >
              <div className="mb-2 flex items-start justify-between gap-2">
                <span className="min-w-0 break-words text-sm font-medium text-text">{aspek.aspek}</span>
                <span
                  className={classNames(
                    'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold',
                    getSkorColor(aspek.skor, aspek.skorMaks)
                  )}
                >
                  {aspek.skor}/{aspek.skorMaks}
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-white/50">
                <div
                  className={classNames(
                    'h-1.5 rounded-full transition-all duration-500',
                    aspek.skor / aspek.skorMaks >= 0.75
                      ? 'bg-secondary'
                      : aspek.skor / aspek.skorMaks >= 0.5
                      ? 'bg-warning'
                      : 'bg-danger'
                  )}
                  style={{ width: `${(aspek.skor / aspek.skorMaks) * 100}%` }}
                />
              </div>
              <p className="mt-1.5 break-words text-xs text-text-muted">{aspek.deskriptor}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Teks OCR */}
      {hasilOCR && (
        <div className="rounded-xl border border-border bg-surface p-4 shadow-sm sm:p-6">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-text">
            <svg className="h-4 w-4 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16m-7 6h7" />
            </svg>
            Hasil Ekstraksi Teks (OCR)
          </h3>
          <pre className="max-h-72 overflow-auto overscroll-contain whitespace-pre-wrap break-words rounded-lg border border-border bg-gray-50 p-3 font-sans text-xs leading-relaxed text-text-muted">
            {hasilOCR}
          </pre>
        </div>
      )}

      {/* Feedback AI */}
      {feedbackAI && (
        <div className="rounded-xl border border-border bg-surface p-4 shadow-sm sm:p-6">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-text">
            <svg className="h-4 w-4 text-accent" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
            </svg>
            Feedback AI
          </h3>
          <div className="space-y-1 break-words text-sm leading-relaxed text-text">
            {feedbackAI.split('\n').map((line, i) => (
              <p key={i}>{line}</p>
            ))}
          </div>

          {rekomendasi && (
            <div className="mt-3 border-t border-border pt-3">
              <p className="mb-1 text-xs font-medium text-text-muted">Rekomendasi:</p>
              <p className="break-words text-sm text-text">{rekomendasi}</p>
            </div>
          )}
        </div>
      )}

      {/* Action */}
      <div className="text-center">
        <button
          onClick={onReset}
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-semibold text-white shadow-sm transition-all duration-150 hover:bg-primary-dark active:scale-[0.98] sm:w-auto sm:px-8"
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          Penilaian Baru
        </button>
      </div>
    </div>
  )
}

function InfoItem({ label, value }) {
  return (
    <div className="min-w-0">
      <p className="text-xs text-text-muted">{label}</p>
      <p className="break-words text-sm font-medium text-text">{value || '-'}</p>
    </div>
  )
}
