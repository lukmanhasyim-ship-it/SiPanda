function classNames(...classes) {
  return classes.filter(Boolean).join(' ')
}

const TONES = {
  success: 'bg-secondary text-white',
  error: 'bg-danger text-white',
  info: 'bg-text text-white',
}

export default function Toast({ message, type = 'success', onClose }) {
  if (!message) return null

  const isError = type === 'error'

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-[70] px-3 pb-safe-offset sm:inset-x-auto sm:bottom-auto sm:right-4 sm:top-20 sm:px-0 sm:pb-0">
      <div
        role={isError ? 'alert' : 'status'}
        className={classNames(
          'pointer-events-auto mx-auto flex w-full max-w-md items-start gap-3 rounded-xl px-4 py-3 text-sm font-medium shadow-lg sm:w-auto sm:min-w-72',
          TONES[type] || TONES.success
        )}
      >
        <svg className="mt-0.5 h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          {isError ? (
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
          ) : (
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          )}
        </svg>
        <span className="min-w-0 flex-1 break-words">{message}</span>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup notifikasi"
            className="-my-1.5 -mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-current transition-colors hover:bg-white/15"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        )}
      </div>
    </div>
  )
}
