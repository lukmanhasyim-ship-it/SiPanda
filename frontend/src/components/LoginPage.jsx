import { useEffect, useRef, useState } from 'react'
import { googleLogin } from '../services/authStore'
import { fetchRegistrationClasses, fetchRegistrationStudents } from '../services/siswaApi'

var CLIENT_ID = '254150534305-3i5spnu6d114b4q969qi6k5ggvvreqqe.apps.googleusercontent.com'

export default function LoginPage({ onLoginSuccess }) {
  const btnRef = useRef(null)
  const containerRef = useRef(null)
  const onLoginSuccessRef = useRef(onLoginSuccess)
  const loginModeRef = useRef('teacher')
  const registrationKeyRef = useRef('')
  const widthRef = useRef(320)
  const [buttonWidth, setButtonWidth] = useState(320)
  const [googleReady, setGoogleReady] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [studentLoginOpen, setStudentLoginOpen] = useState(false)
  const [kelasList, setKelasList] = useState([])
  const [kelas, setKelas] = useState('')
  const [siswaList, setSiswaList] = useState([])
  const [registrationKey, setRegistrationKey] = useState('')
  const [loadingKelas, setLoadingKelas] = useState(true)
  const [loadingSiswa, setLoadingSiswa] = useState(false)

  useEffect(function () {
    onLoginSuccessRef.current = onLoginSuccess
  }, [onLoginSuccess])

  useEffect(function () {
    let active = true
    fetchRegistrationClasses()
      .then(function (classes) { if (active) setKelasList(classes || []) })
      .catch(function () { if (active) setError('Daftar kelas siswa tidak dapat dimuat.') })
      .finally(function () { if (active) setLoadingKelas(false) })
    return function () { active = false }
  }, [])

  useEffect(function () {
    const timer = setInterval(function () {
      if (window.google && window.google.accounts && btnRef.current) {
        clearInterval(timer)
        window.google.accounts.id.initialize({
          client_id: CLIENT_ID,
          callback: async function (response) {
            setLoading(true)
            setError('')
            try {
              var studentKey = loginModeRef.current === 'student' ? registrationKeyRef.current : ''
              if (loginModeRef.current === 'student' && !studentKey) {
                throw new Error('Pilih kelas dan nama siswa terlebih dahulu.')
              }
              var user = await googleLogin(response.credential, studentKey)
              onLoginSuccessRef.current(user)
            } catch (err) {
              setError(err.message || 'Gagal verifikasi')
              setLoading(false)
            }
          },
          cancel_on_tap_outside: false,
        })
        setGoogleReady(true)
      }
    }, 200)
    return function () { clearInterval(timer) }
  }, [])

  // Lebar tombol Google mengikuti lebar kartu agar tidak meluber di layar kecil.
  useEffect(function () {
    const updateWidth = function () {
      const available = containerRef.current ? containerRef.current.clientWidth : window.innerWidth
      const next = Math.max(200, Math.min(320, Math.floor(available || 320)))
      if (next !== widthRef.current) {
        widthRef.current = next
        setButtonWidth(next)
      }
    }
    updateWidth()
    window.addEventListener('resize', updateWidth)
    return function () { window.removeEventListener('resize', updateWidth) }
  }, [])

  useEffect(function () {
    if (!googleReady || !btnRef.current || !window.google?.accounts?.id) return
    window.google.accounts.id.renderButton(btnRef.current, {
      type: 'standard',
      shape: 'rectangular',
      theme: 'outline',
      text: 'signin_with',
      size: 'large',
      width: buttonWidth,
      logo_alignment: 'center',
    })
  }, [googleReady, buttonWidth])

  const handleStudentLoginToggle = function () {
    const open = !studentLoginOpen
    setStudentLoginOpen(open)
    loginModeRef.current = open ? 'student' : 'teacher'
    setError('')
    if (!open) {
      setKelas('')
      setSiswaList([])
      setRegistrationKey('')
      registrationKeyRef.current = ''
    }
  }

  const handleClassChange = async function (event) {
    const selectedClass = event.target.value
    setKelas(selectedClass)
    setSiswaList([])
    setRegistrationKey('')
    registrationKeyRef.current = ''
    setError('')
    if (!selectedClass) return

    setLoadingSiswa(true)
    try {
      const students = await fetchRegistrationStudents(selectedClass)
      setSiswaList(students || [])
    } catch (err) {
      setError(err.message || 'Daftar siswa tidak dapat dimuat.')
    } finally {
      setLoadingSiswa(false)
    }
  }

  const handleStudentChange = function (event) {
    const key = event.target.value
    setRegistrationKey(key)
    registrationKeyRef.current = key
    setError('')
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-background px-3 pt-8 pb-[max(2rem,env(safe-area-inset-bottom))] sm:px-4 sm:py-12">
      <div className="w-full max-w-md">
        <div className="mb-6 text-center sm:mb-8">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-xl bg-primary text-xl font-bold text-white shadow-sm">
            SP
          </div>
          <h1 className="text-xl font-bold text-text">Sipanda</h1>
          <p className="mt-1 text-sm text-text-muted">
            Sistem Penilaian Jawaban Siswa Berbasis AI
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-8">
          <h2 className="mb-5 text-center text-base font-semibold text-text">Lanjutkan dengan Google</h2>
          <div ref={containerRef} className="w-full">
            <div ref={btnRef} className="mx-auto w-full max-w-[320px]" />
          </div>

          <button
            type="button"
            onClick={handleStudentLoginToggle}
            disabled={loading}
            className="mt-4 min-h-11 w-full rounded-md border border-border px-4 py-2.5 text-sm font-medium text-text transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {studentLoginOpen ? 'Tutup pilihan login siswa' : 'Masuk sebagai siswa'}
          </button>

          {studentLoginOpen && (
            <div className="mt-4 space-y-4 border-t border-border pt-4">
              <p className="text-sm text-text-muted">Pilih kelas dan nama. Setelah itu, lanjutkan memakai tombol Google di atas.</p>
              <label className="block text-sm font-medium text-text">
                Kelas
                <select
                  value={kelas}
                  onChange={handleClassChange}
                  disabled={loadingKelas || loading}
                  className="mt-1.5 min-h-11 w-full rounded-md border border-border bg-white px-3 py-2.5 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary/20"
                >
                  <option value="">{loadingKelas ? 'Memuat kelas...' : 'Pilih kelas'}</option>
                  {kelasList.map((item) => <option key={item} value={item}>{item}</option>)}
                </select>
              </label>
              <div>
                <p className="mb-1.5 text-sm font-medium text-text">Nama siswa</p>
                {!kelas ? (
                  <p className="rounded-md border border-border bg-gray-50 px-3 py-3 text-sm text-text-muted">Pilih kelas terlebih dahulu</p>
                ) : loadingSiswa ? (
                  <p className="rounded-md border border-border bg-gray-50 px-3 py-3 text-sm text-text-muted">Memuat daftar siswa...</p>
                ) : siswaList.length === 0 ? (
                  <p className="rounded-md border border-border bg-gray-50 px-3 py-3 text-sm text-text-muted">Belum ada siswa pada kelas ini</p>
                ) : (
                  <ul className="max-h-64 divide-y divide-border overflow-y-auto overscroll-contain rounded-md border border-border" aria-label="Daftar siswa">
                    {siswaList.map((student) => (
                      <li key={student.registrationKey}>
                        <button
                          type="button"
                          disabled={loading}
                          aria-pressed={registrationKey === student.registrationKey}
                          onClick={() => handleStudentChange({ target: { value: student.registrationKey } })}
                          className={`flex min-h-11 w-full items-center justify-between gap-3 px-3 py-3 text-left transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-60 ${registrationKey === student.registrationKey ? 'bg-primary-light/50' : 'bg-white'}`}
                        >
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-medium text-text">{student.nama}</span>
                            {student.registered && student.maskedEmail && (
                              <span className="mt-0.5 block truncate text-xs text-text-muted">{student.maskedEmail}</span>
                            )}
                          </span>
                          <span className={`shrink-0 rounded-full px-2 py-1 text-[11px] font-medium ${student.registered ? 'bg-secondary-light text-secondary' : 'bg-gray-100 text-text-muted'}`}>
                            {student.registered ? 'Terdaftar' : 'Belum terdaftar'}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {error && (
            <div className="mt-4 flex items-start gap-2 rounded-lg border border-danger/30 bg-danger-light p-3">
              <svg className="mt-0.5 h-4 w-4 shrink-0 text-danger" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
              </svg>
              <span className="min-w-0 break-words text-xs text-danger">{error}</span>
            </div>
          )}

          {loading && (
            <div className="mt-4 text-center">
              <div className="mx-auto h-5 w-5 animate-spin rounded-full border-2 border-primary-light border-t-primary" />
              <p className="mt-2 text-xs text-text-muted">Memverifikasi...</p>
            </div>
          )}

          <p className="mt-6 text-center text-xs text-text-muted">
            Akun Google akan dikenali otomatis sebagai guru atau siswa.
          </p>
        </div>
      </div>
    </div>
  )
}
