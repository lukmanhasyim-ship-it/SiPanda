/**
 * Sipanda - Sistem Penilaian Jawaban Siswa Berbasis AI
 * Google Apps Script Backend
 *
 * Konfigurasi:
 *   - SPREADSHEET_ID: ID Google Sheets (dari URL)
 *   - GEMINI_API_KEY: API key dari Google AI Studio
 *   - CLOUD_VISION_API_KEY: API key dari Google Cloud Console
 *
 * Set via: File > Project properties > Script properties
 * Atau:  PropertiesService.getScriptProperties().setProperty(key, value)
 */

// ─── Konfigurasi ───────────────────────────────────────────
var DEFAULT_SPREADSHEET_ID = '1GPujrXencCnlEmHx5gXPc4-MMdoIvYNmSG8lqGld4yw'
var DEFAULT_GEMINI_KEY = 'AIzaSyB0sB2uoUlbzHKtd3HvpiYSx5Pf55yT0xE'
var DEFAULT_VISION_KEY = 'AIzaSyANSOPo1ubTkkCHn9Y__4GU3zZpIGj0Eg8'

function getSpreadsheetId() {
  var prop = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID')
  if (prop && prop.trim()) return prop.trim()
  return DEFAULT_SPREADSHEET_ID
}

function getGeminiApiKey() {
  var prop = PropertiesService.getScriptProperties().getProperty('GEMINI_API_KEY')
  if (prop && prop.trim()) return prop.trim()
  return DEFAULT_GEMINI_KEY
}

function getCloudVisionApiKey() {
  var prop = PropertiesService.getScriptProperties().getProperty('CLOUD_VISION_API_KEY')
  if (prop && prop.trim()) return prop.trim()
  return DEFAULT_VISION_KEY
}

var CONFIG = {
  get SPREADSHEET_ID() { return getSpreadsheetId() },
  get GEMINI_API_KEY() { return getGeminiApiKey() },
  get CLOUD_VISION_API_KEY() { return getCloudVisionApiKey() },
  GOOGLE_CLIENT_ID:  '254150534305-3i5spnu6d114b4q969qi6k5ggvvreqqe.apps.googleusercontent.com',
}

function getSpreadsheet() {
  var id = CONFIG.SPREADSHEET_ID
  if (!id) {
    throw new Error('SPREADSHEET_ID belum dikonfigurasi. Atur SPREADSHEET_ID di Script Properties atau Code.gs.')
  }
  try {
    return SpreadsheetApp.openById(id)
  } catch (err) {
    throw new Error('Gagal membuka Google Spreadsheet dengan ID "' + id + '". Pastikan ID benar dan akun Google Apps Script memiliki izin akses Edit: ' + err.message)
  }
}

function setupConfig(spreadsheetId, geminiKey, visionKey) {
  var props = {
    SPREADSHEET_ID: spreadsheetId || DEFAULT_SPREADSHEET_ID,
    GEMINI_API_KEY: geminiKey || DEFAULT_GEMINI_KEY,
    CLOUD_VISION_API_KEY: visionKey || DEFAULT_VISION_KEY,
  }
  PropertiesService.getScriptProperties().setProperties(props)
  return 'Konfigurasi tersimpan: ' + JSON.stringify(props)
}

function checkSpreadsheetConnection() {
  try {
    var ss = getSpreadsheet()
    return {
      connected: true,
      spreadsheetId: CONFIG.SPREADSHEET_ID,
      title: ss.getName(),
      sheets: ss.getSheets().map(function (s) { return s.getName() }),
    }
  } catch (err) {
    return {
      connected: false,
      spreadsheetId: CONFIG.SPREADSHEET_ID,
      error: err.message,
    }
  }
}

var SHEET_NAMES = {
  SISWA: 'Database_Siswa',
  RUBRIK: 'Database_Rubrik',
  SOAL: 'Database_Soal',
  HASIL: 'Hasil_Penilaian',
  ANALISIS: 'Analisis_Jawaban',
  KELAS: 'Database_Kelas',
  MAPEL: 'Database_Mapel',
  GURU: 'Database_Guru',
}

// ─── Entry Point ───────────────────────────────────────────

function doGet() {
  var dbStatus = checkSpreadsheetConnection()
  return sendJson({
    success: true,
    message: 'Sipanda API is running',
    database: dbStatus,
  })
}

function doPost(e) {
  try {
    var data = JSON.parse(e.postData.contents)
    var action = data.action || ''

    ensureAllSheets()

    if (action === 'checkConnection') {
      return sendJson({ success: true, data: checkSpreadsheetConnection() })
    }

    if (action === 'verifyGoogleToken') {
      return handleVerifyGoogleToken(data)
    }

    if (action === 'getRegistrationClasses') {
      return sendJson({ success: true, data: getRegistrationClasses() })
    }

    if (action === 'getRegistrationStudents') {
      var registrationClass = String(data.kelas || '').trim()
      if (!registrationClass) return sendJson({ success: false, error: 'Kelas wajib dipilih' })
      return sendJson({ success: true, data: getRegistrationStudents(registrationClass) })
    }

    if (action === 'getStudentDashboard') {
      var studentUser = verifyGoogleToken(data.googleToken || '')
      if (!studentUser) return sendJson({ success: false, authError: true, error: 'Token Google siswa tidak valid. Silakan masuk kembali.' })
      var linkedStudent = getSiswaByEmail(studentUser.email)
      if (!linkedStudent) return sendJson({ success: false, authError: true, error: 'Email ini tidak terhubung ke data siswa.' })
      return sendJson({
        success: true,
        data: {
          siswa: { nis: linkedStudent.nis, nama: linkedStudent.nama, kelas: linkedStudent.kelas },
          hasil: getAllHasilByNis(linkedStudent.nis),
        },
      })
    }

    var user = requireAuth(data)
    if (!user) {
      return sendJson({ success: false, authError: true, error: 'Token tidak valid. Silakan masuk ulang.' })
    }

    if (action === 'getTeacherDashboard') {
      var dashboardData = {
        siswa: getAllSiswa(),
        kelas: getAllKelas(),
        mapel: getAllMapel(),
        hasil: getRiwayatHasil(100),
        belumDinilai: getSiswaBelumDinilaiPerMapel('', '')
      }
      return sendJson({
        success: true,
        data: dashboardData,
      })
    }

    if (action === 'processAnswer') {
      return handleProcessAnswer(data)
    }

    if (action === 'getSoalByMapel') {
      var soalKelas = String(data.kelas || '').trim()
      var soalMapel = String(data.mapel || '').trim()
      if (!soalKelas || !soalMapel) return sendJson({ success: false, error: 'Kelas dan Mapel wajib diisi' })
      return sendJson({ success: true, data: getSoalByKelasMapel(soalKelas, soalMapel) })
    }

    if (action === 'getAllSoal') {
      return sendJson({ success: true, data: getAllSoal() })
    }

    if (action === 'addSoal') {
      var soalKelasBaru = String(data.kelas || '').trim()
      var soalMapelBaru = String(data.mapel || '').trim()
      var soalNomorBaru = String(data.nomor || '').trim()
      var soalKunciBaru = String(data.kunci || '').trim().toUpperCase()
      var soalTipeBaru = String(data.tipe || data.tipe_soal || '').trim()
      var soalTeksBaru = String(data.soal || data.pertanyaan || '').trim()
      if (!soalKelasBaru || !soalMapelBaru || !/^\d+$/.test(soalNomorBaru)) {
        return sendJson({ success: false, error: 'Kelas, mapel, dan nomor soal wajib diisi dengan benar' })
      }
      return sendJson({ success: true, data: addSoal(soalKelasBaru, soalMapelBaru, soalNomorBaru, soalKunciBaru, soalTipeBaru, soalTeksBaru) })
    }

    if (action === 'updateSoal') {
      var editKelas = String(data.kelas || '').trim()
      var editMapel = String(data.mapel || '').trim()
      var editNomor = String(data.nomor || '').trim()
      var editKunci = String(data.kunci || '').trim().toUpperCase()
      var editTipe = String(data.tipe || data.tipe_soal || '').trim()
      var editTeks = String(data.soal || data.pertanyaan || '').trim()
      if (!editKelas || !editMapel || !/^\d+$/.test(editNomor)) {
        return sendJson({ success: false, error: 'Kelas, mapel, dan nomor soal wajib diisi dengan benar' })
      }
      return sendJson({ success: true, data: updateSoal(editKelas, editMapel, editNomor, editKunci, editTipe, editTeks) })
    }

    if (action === 'deleteSoal') {
      var deletedSoal = deleteSoal(String(data.kelas || '').trim(), String(data.mapel || '').trim(), String(data.nomor || '').trim())
      return sendJson({ success: true, data: { deleted: deletedSoal } })
    }

    if (action === 'submitAssessmentReview') {
      return handleAssessmentReview(data)
    }

    if (action === 'getSiswaByKelas') {
      var kelas = String(data.kelas || '').trim()
      if (!kelas) return sendJson({ success: false, error: 'Kelas wajib diisi' })
      var siswaList = getSiswaByKelas(kelas)
      return sendJson({ success: true, data: siswaList })
    }

    if (action === 'getAllSiswa') {
      var allSiswa = getAllSiswa()
      return sendJson({ success: true, data: allSiswa })
    }

    if (action === 'getRubrikByKelasMapel') {
      var rKelas = String(data.kelas || '').trim()
      var rMapel = String(data.mapel || '').trim()
      if (!rKelas || !rMapel) return sendJson({ success: false, error: 'Kelas dan Mapel wajib diisi' })
      var rubrik = getRubrikByKelasMapel(rKelas, rMapel)
      return sendJson({ success: true, data: rubrik })
    }

    if (action === 'getAllRubrik') {
      var allRubrik = getAllRubrik()
      return sendJson({ success: true, data: allRubrik })
    }

    if (action === 'getRiwayatHasil') {
      var riwayat = getRiwayatHasil(data.limit || 50)
      return sendJson({ success: true, data: riwayat })
    }

    if (action === 'getSiswaBelumDinilaiPerMapel') {
      var kelas = String(data.kelas || '').trim()
      var mapel = String(data.mapel || '').trim()
      return sendJson({ success: true, data: getSiswaBelumDinilaiPerMapel(kelas, mapel) })
    }

    if (action === 'analyzeAnswerSimilarity') {
      if (typeof analyzeAnswerSimilarity !== 'function') {
        return sendJson({
          success: false,
          error: 'Fitur analisis belum tersedia di backend. Pastikan SheetsService.gs versi terbaru sudah dipasang, lalu deploy ulang Web App.',
        })
      }
      var similarityKelas = String(data.kelas || '').trim()
      var similarityMapel = String(data.mapel || '').trim()
      return sendJson({ success: true, data: analyzeAnswerSimilarity(similarityKelas, similarityMapel) })
    }

    if (action === 'analyzeAIIndication') {
      if (typeof analyzeAIIndication !== 'function' || typeof deteksiIndikasiAI !== 'function') {
        return sendJson({
          success: false,
          error: 'Fitur analisis AI belum tersedia di backend. Pastikan SheetsService.gs dan GeminiService.gs versi terbaru sudah dipasang, lalu deploy ulang Web App.',
        })
      }
      var aiKelas = String(data.kelas || '').trim()
      var aiMapel = String(data.mapel || '').trim()
      return sendJson({ success: true, data: analyzeAIIndication(aiKelas, aiMapel) })
    }

    if (action === 'getAnalysisResults') {
      if (typeof getAnalysisResults !== 'function') {
        return sendJson({ success: true, data: [] })
      }
      var analysisKelas = String(data.kelas || '').trim()
      var analysisMapel = String(data.mapel || '').trim()
      return sendJson({ success: true, data: getAnalysisResults(analysisKelas, analysisMapel) })
    }

    if (action === 'addSiswa') {
      if (!data.nis || !data.nama || !data.kelas) return sendJson({ success: false, error: 'NIS, Nama, dan Kelas wajib diisi' })
      var siswa = addSiswa(String(data.nis).trim(), String(data.nama).trim(), String(data.kelas).trim())
      return sendJson({ success: true, data: siswa })
    }

    if (action === 'updateSiswa') {
      if (!data.nis) return sendJson({ success: false, error: 'NIS wajib diisi' })
      var uSiswa = updateSiswa(String(data.nis).trim(), String(data.nama).trim(), String(data.kelas).trim())
      return sendJson({ success: true, data: uSiswa })
    }

    if (action === 'deleteSiswa') {
      if (!data.nis) return sendJson({ success: false, error: 'NIS wajib diisi' })
      deleteSiswa(String(data.nis).trim())
      return sendJson({ success: true })
    }

    if (action === 'addRubrik') {
      if (!data.kelas || !data.mapel || !data.aspek) return sendJson({ success: false, error: 'Kelas, Mapel, dan Aspek wajib diisi' })
      var rubrik = addRubrik(String(data.kelas).trim(), String(data.mapel).trim(), data.aspek)
      return sendJson({ success: true, data: rubrik })
    }

    if (action === 'updateRubrik') {
      if (!data.kelas || !data.mapel) return sendJson({ success: false, error: 'Kelas dan Mapel wajib diisi' })
      deleteRubrik(String(data.kelas).trim(), String(data.mapel).trim())
      var uRubrik = addRubrik(
        String(data.kelasBaru || data.kelas).trim(),
        String(data.mapelBaru || data.mapel).trim(),
        data.aspek || []
      )
      return sendJson({ success: true, data: uRubrik })
    }

    if (action === 'deleteRubrik') {
      if (!data.kelas || !data.mapel) return sendJson({ success: false, error: 'Kelas dan Mapel wajib diisi' })
      deleteRubrik(String(data.kelas).trim(), String(data.mapel).trim())
      return sendJson({ success: true })
    }

    if (action === 'getAllKelas') {
      var kelasList = getAllKelas()
      return sendJson({ success: true, data: kelasList })
    }

    if (action === 'addKelas') {
      if (!data.kelas) return sendJson({ success: false, error: 'Nama kelas wajib diisi' })
      var newKelas = addKelas(String(data.kelas).trim())
      return sendJson({ success: true, data: newKelas })
    }

    if (action === 'deleteKelas') {
      if (!data.kelas) return sendJson({ success: false, error: 'Nama kelas wajib diisi' })
      deleteKelas(String(data.kelas).trim())
      return sendJson({ success: true })
    }

    if (action === 'getAllMapel') {
      var mapelKelasFilter = data.kelas !== undefined && data.kelas !== null ? String(data.kelas).trim() : ''
      var mapelList = getAllMapel(mapelKelasFilter)
      return sendJson({ success: true, data: mapelList })
    }

    if (action === 'getAllMapelEntries') {
      return sendJson({ success: true, data: getAllMapelEntries() })
    }

    if (action === 'addMapel') {
      if (!data.mapel) return sendJson({ success: false, error: 'Nama mapel wajib diisi' })
      var mapelKelasBaru = data.kelas !== undefined && data.kelas !== null ? String(data.kelas).trim() : ''
      var newMapel = addMapel(String(data.mapel).trim(), mapelKelasBaru)
      return sendJson({ success: true, data: newMapel })
    }

    if (action === 'deleteMapel') {
      if (!data.mapel) return sendJson({ success: false, error: 'Nama mapel wajib diisi' })
      var mapelKelasHapus = data.kelas !== undefined && data.kelas !== null ? String(data.kelas).trim() : undefined
      deleteMapel(String(data.mapel).trim(), mapelKelasHapus)
      return sendJson({ success: true })
    }

    if (action === 'importMapel') {
      if (!data.rows || !Array.isArray(data.rows) || data.rows.length === 0) {
        return sendJson({ success: false, error: 'Data mapel wajib diisi' })
      }
      var importMapelCount = importMapel(data.rows)
      return sendJson({ success: true, data: { imported: importMapelCount } })
    }

    if (action === 'importRubrik') {
      if (!data.rows || !Array.isArray(data.rows) || data.rows.length === 0) {
        return sendJson({ success: false, error: 'Data rubrik atau kunci jawaban wajib diisi' })
      }
      var importRubrikResult = importRubrik(data.rows)
      if (importRubrikResult.rubrikImported + importRubrikResult.soalImported === 0) {
        return sendJson({ success: false, error: 'Tidak ada baris rubrik atau kunci jawaban valid untuk diimport' })
      }
      return sendJson({ success: true, data: importRubrikResult })
    }

    return sendJson({ success: false, error: 'Aksi tidak dikenal: ' + action })
  } catch (err) {
    return sendJson({ success: false, error: err.message })
  }
}

// ─── Main Handler ──────────────────────────────────────────

function handleProcessAnswer(data) {
  var nis      = String(data.nis || '').trim()
  var kelas    = String(data.kelas || '').trim()
  var mapel    = String(data.mapel || '').trim()
  var images = Array.isArray(data.images) ? data.images : (data.image ? [data.image] : [])
  images = images.map(function(image) {
    if (typeof image === 'string') {
      var mimeMatch = image.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,/)
      return { data: image, mimeType: mimeMatch ? mimeMatch[1] : 'image/jpeg' }
    }
    return image
  })

  if (!nis)     return sendJson({ success: false, error: 'NIS wajib diisi' })
  if (!kelas)   return sendJson({ success: false, error: 'Kelas wajib diisi' })
  if (!mapel)   return sendJson({ success: false, error: 'Mata pelajaran wajib diisi' })
  var mapelValidation = validateMapelForKelas(kelas, mapel)
  if (mapelValidation) return sendJson({ success: false, error: mapelValidation })
  if (images.length === 0) return sendJson({ success: false, error: 'Pilih minimal satu gambar lembar jawaban' })
  if (images.length > 10) return sendJson({ success: false, error: 'Maksimal 10 gambar per penilaian' })
  for (var imageIndex = 0; imageIndex < images.length; imageIndex++) {
    if (!images[imageIndex] || !images[imageIndex].data) {
      return sendJson({ success: false, error: 'Data gambar ke-' + (imageIndex + 1) + ' tidak valid' })
    }
  }

  // 1. Validasi siswa
  var siswa = getSiswaByNis(nis)
  if (!siswa) {
    return sendJson({ success: false, error: 'Siswa dengan NIS ' + nis + ' tidak ditemukan' })
  }

  // 2. Ambil rubrik dan bank soal
  var rubrik = getRubrikByKelasMapel(kelas, mapel)
  if (!rubrik || rubrik.aspek.length === 0) {
    return sendJson({ success: false, error: 'Rubrik untuk ' + kelas + ' - ' + mapel + ' belum tersedia' })
  }

  var daftarSoal = getSoalByKelasMapel(kelas, mapel)
  var teksSoalKosong = daftarSoal.filter(function (item) { return !item.soal }).length

  // 3. OCR via Gemini
  var ocrText = extractTextFromImage(images)

  // 4. Penilaian AI dengan konteks soal
  var aiResult = nilaiJawaban(ocrText, rubrik, siswa, mapel, daftarSoal)

  var peringatan = ''
  if (daftarSoal.length === 0) {
    peringatan = 'Bank soal untuk ' + kelas + ' - ' + mapel + ' belum tersedia. AI menilai berdasarkan rubrik saja.'
  } else if (teksSoalKosong > 0) {
    peringatan = teksSoalKosong + ' soal belum memiliki teks pertanyaan. Lengkapi di Bank Soal agar analisis AI lebih akurat.'
  }

  return sendJson({
    success: true,
    data: {
      nis: nis,
      namaSiswa: siswa.nama,
      kelas: kelas,
      mapel: mapel,
      timestamp: new Date().toISOString(),
      hasilOCR: ocrText,
      skorAnalitik: aiResult.skorAnalitik,
      totalSkor: aiResult.totalSkor,
      totalMaks: aiResult.totalMaks,
      feedbackAI: aiResult.feedbackAI,
      rekomendasi: aiResult.rekomendasi,
      daftarSoal: daftarSoal,
      peringatan: peringatan,
    },
  })
}

function handleAssessmentReview(data) {
  var aiResult = data.aiResult || {}
  var nis = String(aiResult.nis || '').trim()
  var kelas = String(aiResult.kelas || '').trim()
  var mapel = String(aiResult.mapel || '').trim()
  var jawaban = data.jawaban || []
  if (!nis || !kelas || !mapel) return sendJson({ success: false, error: 'Data hasil AI tidak lengkap' })
  if (!Array.isArray(jawaban)) return sendJson({ success: false, error: 'Jawaban harus berupa daftar pilihan' })
  var mapelValidation = validateMapelForKelas(kelas, mapel)
  if (mapelValidation) return sendJson({ success: false, error: mapelValidation })

  var siswa = getSiswaByNis(nis)
  if (!siswa || siswa.kelas !== kelas) return sendJson({ success: false, error: 'Siswa tidak ditemukan pada kelas yang dipilih' })

  var semuaSoal = getSoalByKelasMapel(kelas, mapel)
  if (semuaSoal.length === 0) return sendJson({ success: false, error: 'Bank soal untuk mapel ini belum tersedia' })
  var soalPG = semuaSoal.filter(function (item) { return item.tipe !== 'Uraian' })
  var jawabanByNomor = {}

  if (soalPG.length === 0) {
    if (jawaban.length > 0) return sendJson({ success: false, error: 'Tidak ada soal pilihan ganda yang perlu dikoreksi' })
  } else {
    for (var i = 0; i < jawaban.length; i++) {
      var nomor = String(jawaban[i].nomor || '').trim()
      var pilihan = String(jawaban[i].jawaban || '').trim().toUpperCase()
      if (!/^[ABCDE-]$/.test(pilihan)) return sendJson({ success: false, error: 'Setiap soal harus dijawab dengan pilihan A sampai E atau kosong' })
      if (!soalPG.some(function (item) { return String(item.nomor) === nomor })) return sendJson({ success: false, error: 'Nomor soal tidak sesuai daftar soal pilihan ganda' })
      jawabanByNomor[nomor] = pilihan
    }
    if (jawaban.length !== soalPG.length) return sendJson({ success: false, error: 'Jumlah jawaban tidak sesuai dengan jumlah soal pilihan ganda' })
  }

  var skorAnalitik = Array.isArray(aiResult.skorAnalitik) ? aiResult.skorAnalitik : []
  var skorEsai = 0
  var maksEsai = 0
  for (var e = 0; e < skorAnalitik.length; e++) {
    var skorEsaiItem = skorAnalitik[e]
    var skorMaksEsai = Math.max(1, Number(skorEsaiItem.skorMaks) || 4)
    skorEsaiItem.skor = Math.max(1, Math.min(skorMaksEsai, Number(skorEsaiItem.skor) || 1))
    skorEsaiItem.skorMaks = skorMaksEsai
    skorEsai += skorEsaiItem.skor
    maksEsai += skorMaksEsai
  }

  var skorPG = 0
  for (var j = 0; j < soalPG.length; j++) {
    var kunci = soalPG[j]
    var jawabanSiswa = jawabanByNomor[String(kunci.nomor)]
    var benar = jawabanSiswa === kunci.kunci
    if (benar) skorPG++
    skorAnalitik.push({
      aspek: 'Soal ' + kunci.nomor,
      skor: benar ? 1 : 0,
      skorMaks: 1,
      deskriptor: benar ? 'Benar' : 'Jawaban: ' + (jawabanSiswa === '-' ? 'Kosong' : jawabanSiswa) + ' | Kunci: ' + kunci.kunci,
      feedback: benar ? 'Jawaban benar' : 'Jawaban belum tepat',
    })
  }

  var totalSkor = skorEsai + skorPG
  var totalMaks = maksEsai + soalPG.length
  var nilaiAkhir = totalMaks > 0 ? Math.round((totalSkor / totalMaks) * 100) : 0
  var feedbackAI = String(aiResult.feedbackAI || '')
  if (soalPG.length > 0) {
    feedbackAI += (feedbackAI ? '\n' : '') + 'PG benar: ' + skorPG + ' dari ' + soalPG.length + ' soal.'
  }
  var rekomendasi = String(aiResult.rekomendasi || '')
  var hasilOCR = String(aiResult.hasilOCR || '')
  if (soalPG.length > 0) {
    var hasilJawaban = jawaban.map(function (item) { return item.nomor + '. ' + String(item.jawaban).toUpperCase() }).join('\n')
    hasilOCR += '\n\nJawaban PG\n' + hasilJawaban
  }
  var soalTeks = formatDaftarSoal(semuaSoal)

  simpanHasil({
    nis: nis,
    namaSiswa: siswa.nama,
    kelas: kelas,
    mapel: mapel,
    hasilOCR: hasilOCR,
    skorAnalitik: JSON.stringify(skorAnalitik),
    feedbackAI: feedbackAI,
    rekomendasi: rekomendasi,
    totalSkor: totalSkor,
    totalMaks: totalMaks,
    soal: soalTeks,
  })

  return sendJson({
    success: true,
    data: {
      nis: nis,
      namaSiswa: siswa.nama,
      kelas: kelas,
      mapel: mapel,
      timestamp: new Date().toISOString(),
      hasilOCR: hasilOCR,
      skorAnalitik: skorAnalitik,
      totalSkor: totalSkor,
      totalMaks: totalMaks,
      nilaiAkhir: nilaiAkhir,
      feedbackAI: feedbackAI,
      rekomendasi: rekomendasi,
      soal: soalTeks,
    },
  })
}

// ─── Auth ──────────────────────────────────────────────────

function requireAuth(data) {
  var token = data.googleToken || ''
  if (!token) return null
  var user = verifyGoogleToken(token)
  if (!user || !isRegisteredTeacherEmail(user.email)) return null
  return user
}

function isRegisteredTeacherEmail(email) {
  if (!email) return false
  var normalizedEmail = String(email || '').trim().toLowerCase()
  try {
    var ss = getSpreadsheet()
    var sheet = ss.getSheetByName(SHEET_NAMES.GURU)
    if (!sheet) return false
    var values = sheet.getDataRange().getValues()
    if (values.length < 2) {
      // Jika Database_Guru masih kosong, daftarkan guru yang masuk sebagai guru pertama
      sheet.appendRow(['Guru Utama', normalizedEmail])
      return true
    }
    var emailColumn = -1
    for (var column = 0; column < values[0].length; column++) {
      var header = String(values[0][column] || '').trim().toLowerCase()
      if (header === 'email' || header === 'e-mail') {
        emailColumn = column
        break
      }
    }
    if (emailColumn < 0) return false
    for (var row = 1; row < values.length; row++) {
      if (String(values[row][emailColumn] || '').trim().toLowerCase() === normalizedEmail) return true
    }
    return false
  } catch (err) {
    return false
  }
}

function verifyGoogleToken(token) {
  var cache = CacheService.getScriptCache()
  var digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_1, token)
  var cacheKey = 'auth_'
  for (var i = 0; i < digest.length; i++) {
    var hex = (digest[i] & 0xFF).toString(16)
    if (hex.length === 1) hex = '0' + hex
    cacheKey += hex
  }
  var cached = cache.get(cacheKey)
  if (cached) return JSON.parse(cached)

  var response = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(token), {
    muteHttpExceptions: true,
    contentType: 'application/x-www-form-urlencoded',
  })

  if (response.getResponseCode() !== 200) return null

  var payload = JSON.parse(response.getContentText())

  if (payload.aud !== CONFIG.GOOGLE_CLIENT_ID) return null
  if (payload.email_verified !== true && payload.email_verified !== 'true') return null
  var userInfo = {
    email: payload.email,
    name: payload.name || payload.email.split('@')[0],
    picture: payload.picture || '',
  }

  cache.put(cacheKey, JSON.stringify(userInfo), 300)
  return userInfo
}

function handleVerifyGoogleToken(data) {
  var user = verifyGoogleToken(data.googleToken || '')
  if (!user) {
    return sendJson({ success: false, error: 'Token Google tidak valid. Silakan coba masuk kembali.' })
  }

  if (data.registrationKey) {
    return handleStudentRegistration(user, String(data.registrationKey).trim())
  }

  if (isRegisteredTeacherEmail(user.email)) {
    return sendJson({ success: true, data: Object.assign({}, user, { role: 'teacher' }) })
  }

  var student = getSiswaByEmail(user.email)
  if (student) {
    return sendJson({
      success: true,
      data: {
        email: user.email,
        name: user.name || student.nama,
        picture: user.picture || '',
        role: 'student',
        nis: student.nis,
        namaSiswa: student.nama,
        kelas: student.kelas,
      },
    })
  }

  return sendJson({
    success: false,
    error: 'Email ini belum terdaftar sebagai guru atau siswa. Jika Anda siswa, pilih menu Siswa, cari kelas dan nama, lalu lanjutkan dengan akun Google untuk mendaftarkan email. Jika Anda guru, hubungi administrator.',
  })
}

function handleStudentRegistration(user, registrationKey) {
  var cache = CacheService.getScriptCache()
  var cachedSelection = cache.get('student_registration_' + registrationKey)
  if (!cachedSelection) {
    return sendJson({ success: false, error: 'Pilihan siswa kedaluwarsa. Pilih nama siswa kembali.' })
  }

  var selection = JSON.parse(cachedSelection)
  var siswa = getSiswaByNis(selection.nis)
  if (!siswa || siswa.kelas !== selection.kelas) {
    cache.remove('student_registration_' + registrationKey)
    return sendJson({ success: false, error: 'Data siswa tidak lagi sesuai. Pilih siswa kembali.' })
  }

  var email = String(user.email || '').trim().toLowerCase()
  if (!email) return sendJson({ success: false, error: 'Email akun Google tidak ditemukan' })

  var allSiswa = getAllSiswa()
  for (var i = 0; i < allSiswa.length; i++) {
    var existingEmail = String(allSiswa[i].email || '').trim().toLowerCase()
    if (existingEmail && existingEmail === email && allSiswa[i].nis !== siswa.nis) {
      return sendJson({ success: false, error: 'Email ini sudah terdaftar pada siswa lain.' })
    }
  }

  var currentEmail = String(siswa.email || '').trim().toLowerCase()
  if (currentEmail && currentEmail !== email) {
    return sendJson({ success: false, error: 'Siswa ini sudah terdaftar dengan email lain. Hubungi guru untuk memperbarui data.' })
  }
  if (!currentEmail) setSiswaEmail(siswa.nis, email)

  cache.remove('student_registration_' + registrationKey)
  return sendJson({
    success: true,
    data: {
      email: email,
      name: user.name || siswa.nama,
      picture: user.picture || '',
      role: 'student',
      nis: siswa.nis,
      namaSiswa: siswa.nama,
      kelas: siswa.kelas,
    },
  })
}

var _sheetsEnsured = false
function ensureAllSheets() {
  if (_sheetsEnsured) return
  var ss = getSpreadsheet()
  var names = SHEET_NAMES
  var headers = {
    Database_Siswa: ['NIS', 'Nama_Siswa', 'Kelas', 'Email'],
    Database_Rubrik: ['Kelas', 'Mapel', 'Aspek_Penilaian', 'Skor_4', 'Skor_3', 'Skor_2', 'Skor_1'],
    Database_Soal: ['Kelas', 'Mapel', 'No_Soal', 'Kunci_Jawaban', 'Tipe_Soal', 'Soal'],
    Hasil_Penilaian: ['Timestamp', 'NIS', 'Nama_Siswa', 'Kelas', 'Mapel', 'Hasil_OCR', 'Skor_Analitik', 'Feedback_AI', 'Rekomendasi', 'Total_Skor', 'Total_Maks', 'Soal'],
    Analisis_Jawaban: ['Timestamp_Analisis', 'Kelas', 'Mapel', 'NIS', 'Nama_Siswa', 'Indikasi_AI', 'Keyakinan_AI', 'Alasan_AI', 'Ciri_AI', 'Metode_AI', 'Indikasi_Mencontek', 'Kemiripan_Tertinggi', 'Kemiripan'],
    Database_Kelas: ['Kelas'],
    Database_Mapel: ['Kelas', 'Mapel'],
    Database_Guru: ['Nama_Guru', 'Email'],
  }
  for (var key in names) {
    var sheetName = names[key]
    var sheet = ss.getSheetByName(sheetName)
    if (!sheet) {
      sheet = ss.insertSheet(sheetName)
      if (headers[sheetName]) sheet.appendRow(headers[sheetName])
    }
  }
  _ensureSiswaEmailColumn()
  if (typeof _ensureSheetColumns === 'function') {
    _ensureSheetColumns(SHEET_NAMES.SOAL)
    _ensureSheetColumns(SHEET_NAMES.HASIL)
    _ensureSheetColumns(SHEET_NAMES.ANALISIS)
    _ensureSheetColumns(SHEET_NAMES.MAPEL)
  }
  _sheetsEnsured = true
}

function getSiswaBelumDinilaiPerMapel(kelasFilter, mapelFilter) {
  var allSiswa = getAllSiswa()
  var allHasil = getRiwayatHasil(99999)
  var allEntries = getAllMapelEntries()

  // Build map of kelas -> siswa NIS and a set of known classes.
  var siswaByKelas = {}
  var knownKelas = {}
  for (var i = 0; i < allSiswa.length; i++) {
    var kelasSiswa = String(allSiswa[i].kelas).trim()
    if (!kelasSiswa) continue
    knownKelas[kelasSiswa] = true
    if (!siswaByKelas[kelasSiswa]) siswaByKelas[kelasSiswa] = []
    siswaByKelas[kelasSiswa].push(allSiswa[i].nis)
  }
  var daftarKelas = getAllKelas()
  for (var d = 0; d < daftarKelas.length; d++) {
    var kelasDaftar = String(daftarKelas[d] || '').trim()
    if (kelasDaftar) knownKelas[kelasDaftar] = true
  }

  // mapelByKelas: kelas -> { normalizedMapel: displayName }
  var mapelByKelas = {}
  function registerMapel(kelas, mapel) {
    var kelasName = String(kelas || '').trim()
    var mapelName = String(mapel || '').trim()
    if (!kelasName || !mapelName) return
    if (!mapelByKelas[kelasName]) mapelByKelas[kelasName] = {}
    var key = mapelName.toLowerCase()
    if (!mapelByKelas[kelasName][key]) mapelByKelas[kelasName][key] = mapelName
  }

  for (var kelasKnown in knownKelas) {
    if (!mapelByKelas[kelasKnown]) mapelByKelas[kelasKnown] = {}
  }

  // Mapel global berlaku untuk semua kelas; mapel berkelas hanya untuk kelasnya.
  for (var e = 0; e < allEntries.length; e++) {
    var entry = allEntries[e]
    if (entry.kelas) {
      registerMapel(entry.kelas, entry.mapel)
    } else {
      for (var kelasGlobal in knownKelas) registerMapel(kelasGlobal, entry.mapel)
    }
  }

  // Riwayat hasil tetap dihitung walau mapel belum terdaftar.
  var graded = {}
  for (var h = 0; h < allHasil.length; h++) {
    var hasil = allHasil[h]
    var hasilKelas = String(hasil.kelas || '').trim()
    var hasilMapel = String(hasil.mapel || '').trim()
    registerMapel(hasilKelas, hasilMapel)
    if (!hasilKelas || !hasilMapel) continue
    var gradedKey = hasilKelas.toLowerCase() + '|' + hasilMapel.toLowerCase()
    if (!graded[gradedKey]) graded[gradedKey] = {}
    graded[gradedKey][String(hasil.nis).trim()] = true
  }

  var filterKelas = String(kelasFilter || '').trim().toLowerCase()
  var filterMapel = String(mapelFilter || '').trim().toLowerCase()

  var kelasList = []
  if (filterKelas) {
    for (var kelasKey in knownKelas) {
      if (kelasKey.toLowerCase() === filterKelas) {
        kelasList.push(kelasKey)
        break
      }
    }
    if (kelasList.length === 0) kelasList.push(String(kelasFilter).trim())
  } else {
    kelasList = Object.keys(knownKelas)
  }

  var result = {}
  for (var k = 0; k < kelasList.length; k++) {
    var kelas = kelasList[k]
    var mapelMap = mapelByKelas[kelas] || {}
    var siswaInKelas = siswaByKelas[kelas] || []

    for (var mapelKey in mapelMap) {
      if (filterMapel && mapelKey !== filterMapel) continue
      var mapel = mapelMap[mapelKey]
      var gradedNIS = graded[kelas.toLowerCase() + '|' + mapelKey] || {}
      var ungraded = []
      for (var s = 0; s < siswaInKelas.length; s++) {
        if (!gradedNIS[String(siswaInKelas[s]).trim()]) ungraded.push(siswaInKelas[s])
      }
      if (ungraded.length === 0) continue
      if (!result[mapel]) result[mapel] = {}
      result[mapel][kelas] = ungraded.sort()
    }
  }

  return result
}

function sendJson(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON)
}
