import { useState } from 'react'
import Layout from './components/Layout'
import LoginPage from './components/LoginPage'
import UploadForm from './components/UploadForm'
import ReviewAnswers from './components/ReviewAnswers'
import ResultCard from './components/ResultCard'
import LoadingSpinner from './components/LoadingSpinner'
import History from './components/History'
import FinalGrades from './components/FinalGrades'
import KeyManagement from './components/KeyManagement'
import SiswaManager from './components/SiswaManager'
import KelasManager from './components/KelasManager'
import MapelManager from './components/MapelManager'
import StudentDashboard from './components/StudentDashboard'
import TeacherDashboard from './components/TeacherDashboard'
import { processAnswer, submitAssessmentReview } from './services/hasilApi'
import { getCurrentUser, isLoggedIn, logout } from './services/authStore'

export default function App() {
  const [authenticated, setAuthenticated] = useState(isLoggedIn())
  const [currentUser, setCurrentUser] = useState(getCurrentUser())
  const [activeNav, setActiveNav] = useState('dashboard')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState(null)
  const [aiReview, setAiReview] = useState(null)
  const [error, setError] = useState(null)

  const handleSubmit = async (formData) => {
    setLoading(true)
    setError(null)
    setResult(null)

    try {
      const response = await processAnswer(formData)
      if (response.success) {
        setAiReview(response.data)
      } else {
        setError(response.error || 'Gagal memproses penilaian')
      }
    } catch (err) {
      setError(err.message || 'Terjadi kesalahan saat memproses penilaian')
    } finally {
      setLoading(false)
    }
  }

  const handleSaveReview = async (reviewData) => {
    setLoading(true)
    setError(null)
    try {
      const response = await submitAssessmentReview({
        ...reviewData,
        aiResult: reviewData.aiResult || aiReview,
      })
      if (response.success) {
        setResult(response.data)
        setAiReview(null)
      } else {
        setError(response.error || 'Gagal menyimpan hasil review')
      }
    } catch (err) {
      setError(err.message || 'Terjadi kesalahan saat menyimpan hasil review')
    } finally {
      setLoading(false)
    }
  }

  const handleReset = () => {
    setResult(null)
    setAiReview(null)
    setError(null)
    setActiveNav('upload')
  }

  const handleLoginSuccess = (user) => {
    setCurrentUser(user)
    setAuthenticated(true)
  }

  const handleLogout = () => {
    logout()
    setCurrentUser(null)
    setAuthenticated(false)
  }

  const renderContent = () => {
    if (activeNav === 'dashboard') {
      return <TeacherDashboard user={currentUser} onNavigate={setActiveNav} />
    }

    if (activeNav === 'siswa') {
      return <SiswaManager />
    }

    if (activeNav === 'rubrik') {
      return <KeyManagement />
    }

    if (activeNav === 'history') {
      return <History />
    }

    if (activeNav === 'nilai') {
      return <FinalGrades />
    }

    if (activeNav === 'kelas') {
      return <KelasManager />
    }

    if (activeNav === 'mapel') {
      return <MapelManager />
    }

    if (result) {
      return <ResultCard data={result} onReset={handleReset} />
    }

    if (aiReview) {
      return <ReviewAnswers data={aiReview} onSubmit={handleSaveReview} loading={loading} />
    }

    return (
      <div>
        {/* Error Alert */}
        {error && (
          <div
            role="alert"
            className="mx-auto mb-6 flex max-w-2xl items-start gap-3 rounded-xl border border-danger/30 bg-danger-light p-3 sm:p-4"
          >
            <svg className="mt-0.5 h-5 w-5 shrink-0 text-danger" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
            </svg>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-danger">Gagal Memproses</p>
              <p className="mt-0.5 break-words text-xs text-danger/80">{error}</p>
            </div>
            <button
              type="button"
              onClick={() => setError(null)}
              aria-label="Tutup pesan kesalahan"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-danger transition-colors hover:bg-danger/10"
            >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        )}

        {loading ? (
          <LoadingSpinner message="Menganalisis jawaban siswa..." />
        ) : (
          <UploadForm onSubmit={handleSubmit} loading={loading} />
        )}
      </div>
    )
  }

  if (!authenticated) {
    return <LoginPage onLoginSuccess={handleLoginSuccess} />
  }

  if (currentUser?.role === 'student') {
    return <StudentDashboard user={currentUser} onLogout={handleLogout} />
  }

  return (
    <Layout activeNav={activeNav} onNavChange={setActiveNav} onLogout={handleLogout}>
      {renderContent()}
    </Layout>
  )
}
