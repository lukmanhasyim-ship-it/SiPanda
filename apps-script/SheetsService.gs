/**
 * SheetsService — Operasi CRUD Google Sheets
 *
 * Tabs:
 *   Database_Siswa : NIS | Nama_Siswa | Kelas | Email
 *   Database_Rubrik: Kelas | Mapel | Aspek_Penilaian | Skor_4 | Skor_3 | Skor_2 | Skor_1
 *   Database_Soal  : Kelas (opsional) | Mapel | No_Soal | Kunci_Jawaban | Tipe_Soal | Soal
 *   Hasil_Penilaian: Timestamp | NIS | Nama_Siswa | Kelas | Mapel | Hasil_OCR | Skor_Analitik | Feedback_AI | Rekomendasi | Total_Skor | Total_Maks | Soal
 *   Analisis_Jawaban: Timestamp_Analisis | Kelas | Mapel | NIS | Nama_Siswa | Indikasi_AI | Keyakinan_AI | Alasan_AI | Ciri_AI | Metode_AI | Indikasi_Mencontek | Kemiripan_Tertinggi | Kemiripan
 *   Database_Kelas : Kelas
 *   Database_Mapel : Kelas (opsional, kosong = semua kelas) | Mapel
 *   Database_Guru  : Nama_Guru | Email
 */

function _getSheet(name, headers) {
  var ss = getSpreadsheet()
  var sheet = ss.getSheetByName(name)
  if (!sheet) {
    sheet = ss.insertSheet(name)
    if (headers) sheet.appendRow(headers)
  }
  return sheet
}

var SHEET_HEADERS = {
  Database_Siswa: ['NIS', 'Nama_Siswa', 'Kelas', 'Email'],
  Database_Rubrik: ['Kelas', 'Mapel', 'Aspek_Penilaian', 'Skor_4', 'Skor_3', 'Skor_2', 'Skor_1'],
  Database_Soal: ['Kelas', 'Mapel', 'No_Soal', 'Kunci_Jawaban', 'Tipe_Soal', 'Soal'],
  Hasil_Penilaian: ['Timestamp', 'NIS', 'Nama_Siswa', 'Kelas', 'Mapel', 'Hasil_OCR', 'Skor_Analitik', 'Feedback_AI', 'Rekomendasi', 'Total_Skor', 'Total_Maks', 'Soal'],
  Analisis_Jawaban: ['Timestamp_Analisis', 'Kelas', 'Mapel', 'NIS', 'Nama_Siswa', 'Indikasi_AI', 'Keyakinan_AI', 'Alasan_AI', 'Ciri_AI', 'Metode_AI', 'Indikasi_Mencontek', 'Kemiripan_Tertinggi', 'Kemiripan'],
  Database_Kelas: ['Kelas'],
  Database_Mapel: ['Kelas', 'Mapel'],
  Database_Guru: ['Nama_Guru', 'Email'],
}

function _getDataRange(name) {
  var sheet = _getSheet(name, SHEET_HEADERS[name])
  var range = sheet.getDataRange()
  var values = range.getValues()
  if (values.length < 2) return []
  var headers = values[0]
  var rows = []
  for (var i = 1; i < values.length; i++) {
    var row = {}
    for (var j = 0; j < headers.length; j++) {
      row[headers[j]] = values[i][j]
    }
    rows.push(row)
  }
  return rows
}

function _findHeaderIndex(headers, aliases) {
  for (var i = 0; i < headers.length; i++) {
    var header = String(headers[i] || '').trim().toLowerCase()
    if (!header) continue
    for (var j = 0; j < aliases.length; j++) {
      if (header === String(aliases[j] || '').trim().toLowerCase()) return i
    }
  }
  return -1
}

function _ensureSheetColumns(sheetName) {
  var expected = SHEET_HEADERS[sheetName]
  if (!expected) return null
  var sheet = _getSheet(sheetName, expected)
  var lastColumn = Math.max(sheet.getLastColumn(), 1)
  var headers = sheet.getRange(1, 1, 1, lastColumn).getValues()[0]
  var hasHeader = false
  for (var h = 0; h < headers.length; h++) {
    if (String(headers[h] || '').trim()) {
      hasHeader = true
      break
    }
  }
  if (!hasHeader) {
    sheet.getRange(1, 1, 1, expected.length).setValues([expected])
    return sheet
  }

  var existing = {}
  for (var i = 0; i < headers.length; i++) {
    var value = String(headers[i] || '').trim().toLowerCase()
    if (value) existing[value] = true
  }

  var missing = []
  for (var j = 0; j < expected.length; j++) {
    if (!existing[String(expected[j]).toLowerCase()]) missing.push(expected[j])
  }
  if (missing.length > 0) {
    sheet.getRange(1, lastColumn + 1, 1, missing.length).setValues([missing])
  }
  return sheet
}

function _normalizeTipeSoalValue(value) {
  var raw = String(value || '').trim().toLowerCase()
  if (raw === 'uraian' || raw === 'esai' || raw === 'essay' || raw === 'isian') return 'Uraian'
  if (raw === 'pg' || raw === 'pilihan ganda' || raw === 'pilihan_ganda' || raw === 'multiple choice') return 'PG'
  return ''
}

function _readTeksSoal(row) {
  return String(
    row['Soal'] ||
    row['Pertanyaan'] ||
    row['Teks_Soal'] ||
    row['Teks Soal'] ||
    row['pertanyaan'] ||
    row['teks_soal'] ||
    ''
  ).trim()
}

function _readTipeSoal(row) {
  var explicit = _normalizeTipeSoalValue(
    row['Tipe_Soal'] || row['Tipe Soal'] || row['Tipe'] || row['Jenis_Soal'] || row['Jenis Soal']
  )
  if (explicit) return explicit
  var kunci = String(row['Kunci_Jawaban'] || row['Kunci Jawaban'] || row['Kunci'] || row['Jawaban_Benar'] || '').trim().toUpperCase()
  if (/^[ABCDE]$/.test(kunci)) return 'PG'
  if (_readTeksSoal(row)) return 'Uraian'
  return 'PG'
}

function _validateSoalInput(tipe, kunci, soal) {
  var normalizedTipe = _normalizeTipeSoalValue(tipe)
  var normalizedKunci = String(kunci || '').trim().toUpperCase()
  var normalizedSoal = String(soal || '').trim()

  if (!normalizedTipe) {
    if (/^[ABCDE]$/.test(normalizedKunci)) normalizedTipe = 'PG'
    else if (normalizedSoal) normalizedTipe = 'Uraian'
  }

  if (normalizedTipe === 'PG') {
    if (!/^[ABCDE]$/.test(normalizedKunci)) throw new Error('Kunci jawaban PG wajib diisi dengan A-E')
  } else if (normalizedTipe === 'Uraian') {
    if (!normalizedSoal) throw new Error('Teks soal uraian wajib diisi')
  } else {
    throw new Error('Tipe soal wajib PG atau Uraian')
  }

  return {
    tipe: normalizedTipe,
    kunci: normalizedTipe === 'PG' ? normalizedKunci : '',
    soal: normalizedSoal,
  }
}

function _appendMappedRow(sheetName, values) {
  var sheet = _ensureSheetColumns(sheetName) || _getSheet(sheetName, SHEET_HEADERS[sheetName])
  var expected = SHEET_HEADERS[sheetName] || []
  var lastColumn = Math.max(sheet.getLastColumn(), expected.length, 1)
  var headers = sheet.getRange(1, 1, 1, lastColumn).getValues()[0]
  var row = []
  for (var c = 0; c < lastColumn; c++) row.push('')
  for (var i = 0; i < headers.length; i++) {
    var key = String(headers[i] || '').trim()
    if (key && Object.prototype.hasOwnProperty.call(values, key)) {
      row[i] = values[key]
    }
  }
  sheet.appendRow(row)
}

function _findSoalSheetRow(kelas, mapel, nomor) {
  var sheet = _getSheet(SHEET_NAMES.SOAL, SHEET_HEADERS.Database_Soal)
  var values = sheet.getDataRange().getValues()
  if (values.length < 2) return null
  var headers = values[0]
  var kelasIndex = _findHeaderIndex(headers, ['Kelas'])
  var mapelIndex = _findHeaderIndex(headers, ['Mapel', 'Mata_Pelajaran', 'Mata Pelajaran', 'mapel'])
  var nomorIndex = _findHeaderIndex(headers, ['No_Soal', 'Nomor_Soal', 'Nomor Soal', 'No. Soal', 'No Soal', 'Nomor', 'No'])
  if (kelasIndex < 0 || mapelIndex < 0 || nomorIndex < 0) {
    throw new Error('Struktur Database_Soal tidak valid: kolom Kelas, Mapel, dan No_Soal wajib ada')
  }
  for (var i = 1; i < values.length; i++) {
    if (
      String(values[i][kelasIndex] || '').trim() === String(kelas || '').trim() &&
      String(values[i][mapelIndex] || '').trim() === String(mapel || '').trim() &&
      String(values[i][nomorIndex] || '').trim() === String(nomor || '').trim()
    ) {
      return { sheet: sheet, headers: headers, rowIndex: i + 1 }
    }
  }
  return null
}

// ── Siswa ────────────────────────────────────────────

function _ensureSiswaEmailColumn() {
  var sheet = _getSheet(SHEET_NAMES.SISWA, SHEET_HEADERS.Database_Siswa)
  var lastColumn = Math.max(sheet.getLastColumn(), 1)
  var headers = sheet.getRange(1, 1, 1, lastColumn).getValues()[0]
  for (var i = 0; i < headers.length; i++) {
    if (String(headers[i]).trim().toLowerCase() === 'email') return i + 1
  }
  sheet.getRange(1, lastColumn + 1).setValue('Email')
  return lastColumn + 1
}

function setSiswaEmail(nis, email) {
  var emailColumn = _ensureSiswaEmailColumn()
  var sheet = _getSheet(SHEET_NAMES.SISWA)
  var values = sheet.getDataRange().getValues()
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][0]).trim() === String(nis).trim()) {
      sheet.getRange(i + 1, emailColumn).setValue(email)
      return true
    }
  }
  throw new Error('Siswa tidak ditemukan untuk pendaftaran email')
}

function getRegistrationClasses() {
  var siswa = getAllSiswa()
  var classes = {}
  for (var i = 0; i < siswa.length; i++) {
    if (siswa[i].kelas) classes[siswa[i].kelas] = true
  }
  return Object.keys(classes).sort()
}

function getRegistrationStudents(kelas) {
  var allStudents = getAllSiswa()
  var cache = CacheService.getScriptCache()
  var result = []
  for (var i = 0; i < allStudents.length; i++) {
    if (allStudents[i].kelas !== kelas) continue
    var registrationKey = Utilities.getUuid()
    cache.put('student_registration_' + registrationKey, JSON.stringify({ nis: allStudents[i].nis, kelas: kelas }), 600)
    result.push({
      registrationKey: registrationKey,
      nama: allStudents[i].nama,
      registered: Boolean(String(allStudents[i].email || '').trim()),
      maskedEmail: _maskStudentEmail(allStudents[i].email),
    })
  }
  return result
}

function _maskStudentEmail(email) {
  var value = String(email || '').trim()
  var atIndex = value.indexOf('@')
  if (atIndex < 1) return ''
  var username = value.substring(0, atIndex)
  var visible = username.substring(0, Math.min(2, username.length))
  return visible + '***' + value.substring(atIndex)
}

function getAllSiswa() {
  _ensureSiswaEmailColumn()
  var rows = _getDataRange(SHEET_NAMES.SISWA)
  var result = []
  for (var i = 0; i < rows.length; i++) {
    result.push({
      nis: String(rows[i]['NIS'] || '').trim(),
      nama: String(rows[i]['Nama_Siswa'] || '').trim(),
      kelas: String(rows[i]['Kelas'] || '').trim(),
      email: String(rows[i]['Email'] || '').trim(),
    })
  }
  return result
}

function getSiswaByNis(nis) {
  _ensureSiswaEmailColumn()
  var rows = _getDataRange(SHEET_NAMES.SISWA)
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i]['NIS']).trim() === String(nis).trim()) {
      return {
        nis: String(rows[i]['NIS']).trim(),
        nama: String(rows[i]['Nama_Siswa'] || '').trim(),
        kelas: String(rows[i]['Kelas'] || '').trim(),
        email: String(rows[i]['Email'] || '').trim(),
      }
    }
  }
  return null
}

function getSiswaByEmail(email) {
  var normalizedEmail = String(email || '').trim().toLowerCase()
  if (!normalizedEmail) return null
  var rows = getAllSiswa()
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i].email || '').trim().toLowerCase() === normalizedEmail) return rows[i]
  }
  return null
}

function getSiswaByKelas(kelas) {
  var all = getAllSiswa()
  var result = []
  for (var i = 0; i < all.length; i++) {
    if (String(all[i].kelas).trim() === String(kelas).trim()) {
      result.push({
        nis: all[i].nis,
        nama: all[i].nama,
        kelas: all[i].kelas,
      })
    }
  }
  return result
}

function addSiswa(nis, nama, kelas) {
  var sheet = _getSheet(SHEET_NAMES.SISWA)
  sheet.appendRow([nis, nama, kelas])
  return { nis: nis, nama: nama, kelas: kelas }
}

function updateSiswa(nis, nama, kelas) {
  var sheet = _getSheet(SHEET_NAMES.SISWA)
  var data = sheet.getDataRange().getValues()
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][0]).trim() === String(nis).trim()) {
      sheet.getRange(i + 1, 2).setValue(nama)
      sheet.getRange(i + 1, 3).setValue(kelas)
      return { nis: nis, nama: nama, kelas: kelas }
    }
  }
  throw new Error('Siswa dengan NIS ' + nis + ' tidak ditemukan')
}

function deleteSiswa(nis) {
  var sheet = _getSheet(SHEET_NAMES.SISWA)
  var data = sheet.getDataRange().getValues()
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][0]).trim() === String(nis).trim()) {
      sheet.deleteRow(i + 1)
      return true
    }
  }
  throw new Error('Siswa dengan NIS ' + nis + ' tidak ditemukan')
}

function importSiswa(rows) {
  var sheet = _getSheet(SHEET_NAMES.SISWA)
  var added = 0
  for (var i = 0; i < rows.length; i++) {
    var nis = String(rows[i].nis || rows[i].NIS || '').trim()
    var nama = String(rows[i].nama || rows[i].Nama_Siswa || rows[i].nama_siswa || '').trim()
    var kelas = String(rows[i].kelas || rows[i].Kelas || '').trim()
    if (!nis || !nama || !kelas) continue
    sheet.appendRow([nis, nama, kelas])
    added++
  }
  return added
}

// ── Rubrik ────────────────────────────────────────────

function getRubrikByKelasMapel(kelas, mapel) {
  var rows = _getDataRange(SHEET_NAMES.RUBRIK)
  var aspek = []
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i]
    if (String(r['Kelas']).trim() === String(kelas).trim() && String(r['Mapel']).trim() === String(mapel).trim()) {
      aspek.push({
        nama: String(r['Aspek_Penilaian'] || '').trim(),
        skor_4: String(r['Skor_4'] || '').trim(),
        skor_3: String(r['Skor_3'] || '').trim(),
        skor_2: String(r['Skor_2'] || '').trim(),
        skor_1: String(r['Skor_1'] || '').trim(),
      })
    }
  }
  if (aspek.length === 0) return null
  return { kelas: kelas, mapel: mapel, aspek: aspek }
}

function getSoalByKelasMapel(kelas, mapel) {
  var rows = _getDataRange(SHEET_NAMES.SOAL)
  var kelasValue = String(kelas || '').trim()
  var mapelValue = String(mapel || '').trim()
  var candidates = []

  for (var i = 0; i < rows.length; i++) {
    var row = rows[i]
    var rowMapel = String(row['Mapel'] || row['Mata_Pelajaran'] || row['mapel'] || '').trim()
    if (rowMapel !== mapelValue) continue
    var rowKelas = String(row['Kelas'] || '').trim()
    var nomor = row['No_Soal'] || row['Nomor_Soal'] || row['Nomor Soal'] || row['No. Soal'] || row['No Soal'] || row['Nomor'] || row['No']
    var kunci = String(row['Kunci_Jawaban'] || row['Kunci Jawaban'] || row['Kunci'] || row['Jawaban_Benar'] || '').trim().toUpperCase()
    var tipe = _readTipeSoal(row)
    var soal = _readTeksSoal(row)
    if (!nomor) continue
    if (tipe === 'PG' && !/^[ABCDE]$/.test(kunci)) continue
    if (tipe === 'Uraian' && !soal) continue
    candidates.push({
      nomor: String(nomor).trim(),
      kunci: tipe === 'PG' ? kunci : '',
      soal: soal,
      tipe: tipe,
      kelas: rowKelas,
    })
  }

  var hasClassSpecific = { PG: false, Uraian: false }
  for (var c = 0; c < candidates.length; c++) {
    if (candidates[c].kelas === kelasValue) hasClassSpecific[candidates[c].tipe] = true
  }

  var result = []
  for (var r = 0; r < candidates.length; r++) {
    var item = candidates[r]
    if (hasClassSpecific[item.tipe]) {
      if (item.kelas !== kelasValue) continue
    } else if (item.kelas !== '') {
      continue
    }
    result.push({ nomor: item.nomor, kunci: item.kunci, soal: item.soal, tipe: item.tipe })
  }
  result.sort(function(a, b) { return Number(a.nomor) - Number(b.nomor) })
  return result
}

function getNomorSoalByMapel(kelas, mapel) {
  var soal = getSoalByKelasMapel(kelas, mapel)
  return soal.map(function(item) { return item.nomor })
}

function getAllSoal() {
  var rows = _getDataRange(SHEET_NAMES.SOAL)
  var result = []
  for (var i = 0; i < rows.length; i++) {
    var row = rows[i]
    var nomor = row['No_Soal'] || row['Nomor_Soal'] || row['Nomor Soal'] || row['No. Soal'] || row['No Soal'] || row['Nomor'] || row['No']
    var kunci = String(row['Kunci_Jawaban'] || row['Kunci Jawaban'] || row['Kunci'] || row['Jawaban_Benar'] || '').trim().toUpperCase()
    var kelas = String(row['Kelas'] || '').trim()
    var mapel = String(row['Mapel'] || row['Mata_Pelajaran'] || row['mapel'] || '').trim()
    var tipe = _readTipeSoal(row)
    var soal = _readTeksSoal(row)
    if (!nomor || !mapel) continue
    if (tipe === 'PG' && !/^[ABCDE]$/.test(kunci)) continue
    if (tipe === 'Uraian' && !soal) continue
    result.push({
      kelas: kelas,
      mapel: mapel,
      nomor: String(nomor).trim(),
      kunci: tipe === 'PG' ? kunci : '',
      tipe: tipe,
      soal: soal,
    })
  }
  result.sort(function(a, b) {
    var mapelCompare = a.mapel.localeCompare(b.mapel)
    if (mapelCompare !== 0) return mapelCompare
    var kelasCompare = a.kelas.localeCompare(b.kelas)
    return kelasCompare !== 0 ? kelasCompare : Number(a.nomor) - Number(b.nomor)
  })
  return result
}

function addSoal(kelas, mapel, nomor, kunci, tipe, soal) {
  var kelasValue = String(kelas || '').trim()
  var mapelValue = String(mapel || '').trim()
  var nomorValue = String(nomor || '').trim()
  if (!kelasValue || !mapelValue || !/^\d+$/.test(nomorValue)) {
    throw new Error('Kelas, mapel, dan nomor soal wajib diisi')
  }

  _ensureSheetColumns(SHEET_NAMES.SOAL)
  var normalized = _validateSoalInput(tipe, kunci, soal)
  if (_findSoalSheetRow(kelasValue, mapelValue, nomorValue)) {
    throw new Error('Nomor soal tersebut sudah ada di bank soal')
  }

  _appendMappedRow(SHEET_NAMES.SOAL, {
    Kelas: kelasValue,
    Mapel: mapelValue,
    No_Soal: Number(nomorValue),
    Kunci_Jawaban: normalized.kunci,
    Tipe_Soal: normalized.tipe,
    Soal: normalized.soal,
  })
  return {
    kelas: kelasValue,
    mapel: mapelValue,
    nomor: nomorValue,
    kunci: normalized.kunci,
    tipe: normalized.tipe,
    soal: normalized.soal,
  }
}

function updateSoal(kelas, mapel, nomor, kunci, tipe, soal) {
  var kelasValue = String(kelas || '').trim()
  var mapelValue = String(mapel || '').trim()
  var nomorValue = String(nomor || '').trim()
  if (!kelasValue || !mapelValue || !/^\d+$/.test(nomorValue)) {
    throw new Error('Kelas, mapel, dan nomor soal wajib diisi')
  }

  _ensureSheetColumns(SHEET_NAMES.SOAL)
  var normalized = _validateSoalInput(tipe, kunci, soal)
  var found = _findSoalSheetRow(kelasValue, mapelValue, nomorValue)
  if (!found) throw new Error('Soal ' + nomorValue + ' untuk ' + kelasValue + ' - ' + mapelValue + ' tidak ditemukan')

  var kunciIndex = _findHeaderIndex(found.headers, ['Kunci_Jawaban', 'Kunci Jawaban', 'Kunci', 'Jawaban_Benar'])
  var tipeIndex = _findHeaderIndex(found.headers, ['Tipe_Soal', 'Tipe Soal', 'Tipe', 'Jenis_Soal', 'Jenis Soal'])
  var soalIndex = _findHeaderIndex(found.headers, ['Soal', 'Pertanyaan', 'Teks_Soal', 'Teks Soal'])
  if (kunciIndex < 0 || tipeIndex < 0 || soalIndex < 0) {
    throw new Error('Kolom Tipe_Soal/Soal belum tersedia di Database_Soal')
  }

  found.sheet.getRange(found.rowIndex, kunciIndex + 1).setValue(normalized.kunci)
  found.sheet.getRange(found.rowIndex, tipeIndex + 1).setValue(normalized.tipe)
  found.sheet.getRange(found.rowIndex, soalIndex + 1).setValue(normalized.soal)

  return {
    kelas: kelasValue,
    mapel: mapelValue,
    nomor: nomorValue,
    kunci: normalized.kunci,
    tipe: normalized.tipe,
    soal: normalized.soal,
  }
}

function deleteSoal(kelas, mapel, nomor) {
  if (!kelas || !mapel || !/^\d+$/.test(nomor)) throw new Error('Kelas, mapel, dan nomor soal wajib diisi')
  var sheet = _getSheet(SHEET_NAMES.SOAL, SHEET_HEADERS.Database_Soal)
  var values = sheet.getDataRange().getValues()
  if (values.length < 2) throw new Error('Soal tidak ditemukan')
  var headers = values[0]
  var kelasIndex = _findHeaderIndex(headers, ['Kelas'])
  var mapelIndex = _findHeaderIndex(headers, ['Mapel', 'Mata_Pelajaran', 'Mata Pelajaran'])
  var nomorIndex = _findHeaderIndex(headers, ['No_Soal', 'Nomor_Soal', 'Nomor Soal', 'No. Soal', 'No Soal', 'Nomor', 'No'])
  if (kelasIndex < 0 || mapelIndex < 0 || nomorIndex < 0) {
    throw new Error('Struktur Database_Soal tidak valid')
  }
  var deleted = 0
  for (var i = values.length - 1; i >= 1; i--) {
    if (
      String(values[i][kelasIndex] || '').trim() === String(kelas).trim() &&
      String(values[i][mapelIndex] || '').trim() === String(mapel).trim() &&
      String(values[i][nomorIndex] || '').trim() === String(nomor).trim()
    ) {
      sheet.deleteRow(i + 1)
      deleted++
    }
  }
  if (!deleted) throw new Error('Soal tidak ditemukan')
  return deleted
}

function getAllRubrik() {
  var rows = _getDataRange(SHEET_NAMES.RUBRIK)
  var map = {}
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i]
    var key = String(r['Kelas']).trim() + '|' + String(r['Mapel']).trim()
    if (!map[key]) {
      map[key] = { kelas: String(r['Kelas']).trim(), mapel: String(r['Mapel']).trim(), aspek: [] }
    }
    map[key].aspek.push({
      nama: String(r['Aspek_Penilaian'] || '').trim(),
      skor_4: String(r['Skor_4'] || '').trim(),
      skor_3: String(r['Skor_3'] || '').trim(),
      skor_2: String(r['Skor_2'] || '').trim(),
      skor_1: String(r['Skor_1'] || '').trim(),
    })
  }
  var result = []
  for (var key in map) result.push(map[key])
  return result
}

function addRubrik(kelas, mapel, aspek) {
  var sheet = _getSheet(SHEET_NAMES.RUBRIK)
  for (var i = 0; i < aspek.length; i++) {
    sheet.appendRow([
      kelas, mapel,
      aspek[i].nama,
      aspek[i].skor_4 || '',
      aspek[i].skor_3 || '',
      aspek[i].skor_2 || '',
      aspek[i].skor_1 || '',
    ])
  }
  return { kelas: kelas, mapel: mapel, aspek: aspek }
}

function deleteRubrik(kelas, mapel) {
  var sheet = _getSheet(SHEET_NAMES.RUBRIK)
  var data = sheet.getDataRange().getValues()
  var deleted = 0
  for (var i = data.length - 1; i >= 1; i--) {
    if (String(data[i][0]).trim() === String(kelas).trim() && String(data[i][1]).trim() === String(mapel).trim()) {
      sheet.deleteRow(i + 1)
      deleted++
    }
  }
  if (deleted === 0) throw new Error('Rubrik untuk ' + kelas + ' - ' + mapel + ' tidak ditemukan')
  return true
}

function importRubrik(rows) {
  var rubricSheet = _getSheet(SHEET_NAMES.RUBRIK, SHEET_HEADERS.Database_Rubrik)
  _ensureSheetColumns(SHEET_NAMES.SOAL)
  var rubrikImported = 0
  var soalImported = 0
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i]
    var kelas = String(r.kelas || r.Kelas || '').trim()
    var mapel = String(r.mapel || r.Mapel || r.Mata_Pelajaran || '').trim()
    var aspek = String(r.aspek_penilaian || r.Aspek_Penilaian || r.aspek || '').trim()
    var skor4 = String(r.skor_4 || r.Skor_4 || '').trim()
    var skor3 = String(r.skor_3 || r.Skor_3 || '').trim()
    var skor2 = String(r.skor_2 || r.Skor_2 || '').trim()
    var skor1 = String(r.skor_1 || r.Skor_1 || '').trim()
    var nomor = String(r.no_soal || r.No_Soal || r.Nomor_Soal || r['No. Soal'] || r['No Soal'] || r.Nomor || r.No || '').trim()
    var kunci = String(r.kunci_jawaban || r.Kunci_Jawaban || r['Kunci Jawaban'] || r.Kunci || r.Jawaban_Benar || '').trim().toUpperCase()
    var tipe = String(r.tipe_soal || r.Tipe_Soal || r['Tipe Soal'] || r.tipe || r.Tipe || r.jenis_soal || r.Jenis_Soal || '').trim()
    var soal = String(r.soal || r.Soal || r.pertanyaan || r.Pertanyaan || r.teks_soal || r.Teks_Soal || r['Teks Soal'] || '').trim()
    if (!kelas || !mapel) continue

    if (aspek) {
      rubricSheet.appendRow([kelas, mapel, aspek, skor4, skor3, skor2, skor1])
      rubrikImported++
    }

    if (/^\d+$/.test(nomor)) {
      var normalized = null
      try {
        normalized = _validateSoalInput(tipe, kunci, soal)
      } catch (err) {
        normalized = null
      }
      if (normalized) {
        if (_findSoalSheetRow(kelas, mapel, nomor)) {
          updateSoal(kelas, mapel, nomor, kunci, normalized.tipe, soal)
        } else {
          addSoal(kelas, mapel, nomor, kunci, normalized.tipe, soal)
        }
        soalImported++
      }
    }
  }
  return { rubrikImported: rubrikImported, soalImported: soalImported }
}

// ── Kelas ─────────────────────────────────────────────

function getAllKelas() {
  var rows = _getDataRange(SHEET_NAMES.KELAS)
  var result = []
  for (var i = 0; i < rows.length; i++) {
    var nama = String(rows[i]['Kelas'] || '').trim()
    if (nama) result.push(nama)
  }
  return result
}

function addKelas(kelas) {
  var sheet = _getSheet(SHEET_NAMES.KELAS)
  sheet.appendRow([kelas])
  return { kelas: kelas }
}

function deleteKelas(kelas) {
  var sheet = _getSheet(SHEET_NAMES.KELAS)
  var data = sheet.getDataRange().getValues()
  for (var i = data.length - 1; i >= 1; i--) {
    if (String(data[i][0]).trim() === String(kelas).trim()) {
      sheet.deleteRow(i + 1)
      return true
    }
  }
  throw new Error('Kelas ' + kelas + ' tidak ditemukan')
}

// ── Mapel ──────────────────────────────────────────────

function _normalizeMapelKey(value) {
  return String(value || '').trim().toLowerCase()
}

function getAllMapelEntries() {
  var rows = _getDataRange(SHEET_NAMES.MAPEL)
  var seen = {}
  var result = []
  for (var i = 0; i < rows.length; i++) {
    var nama = String(rows[i]['Mapel'] || rows[i]['Mata_Pelajaran'] || rows[i]['Mata Pelajaran'] || rows[i]['mapel'] || '').trim()
    if (!nama) continue
    var kelas = String(rows[i]['Kelas'] || rows[i]['kelas'] || '').trim()
    var key = _normalizeMapelKey(kelas) + '|' + _normalizeMapelKey(nama)
    if (seen[key]) continue
    seen[key] = true
    result.push({ kelas: kelas, mapel: nama })
  }
  result.sort(function (a, b) {
    var kelasCompare = String(a.kelas || '').localeCompare(String(b.kelas || ''))
    if (kelasCompare !== 0) return kelasCompare
    return String(a.mapel || '').localeCompare(String(b.mapel || ''))
  })
  return result
}

function getAllMapel(kelas) {
  var entries = getAllMapelEntries()
  var filterKelas = _normalizeMapelKey(kelas)
  var seen = {}
  var result = []
  for (var i = 0; i < entries.length; i++) {
    var entry = entries[i]
    if (filterKelas && entry.kelas && _normalizeMapelKey(entry.kelas) !== filterKelas) continue
    var key = _normalizeMapelKey(entry.mapel)
    if (!key || seen[key]) continue
    seen[key] = true
    result.push(entry.mapel)
  }
  return result
}

function addMapel(mapel, kelas) {
  var nama = String(mapel || '').trim()
  var kelasName = String(kelas || '').trim()
  if (!nama) throw new Error('Nama mapel wajib diisi')
  var entries = getAllMapelEntries()
  var targetMapel = _normalizeMapelKey(nama)
  var targetKelas = _normalizeMapelKey(kelasName)
  for (var i = 0; i < entries.length; i++) {
    if (_normalizeMapelKey(entries[i].mapel) !== targetMapel) continue
    if (_normalizeMapelKey(entries[i].kelas) !== targetKelas) continue
    var labelKelas = entries[i].kelas ? 'kelas ' + entries[i].kelas : 'semua kelas'
    throw new Error('Mapel ' + nama + ' sudah terdaftar untuk ' + labelKelas)
  }
  _appendMappedRow(SHEET_NAMES.MAPEL, { Kelas: kelasName, Mapel: nama })
  return { kelas: kelasName, mapel: nama }
}

function deleteMapel(mapel, kelas) {
  var sheet = _getSheet(SHEET_NAMES.MAPEL, SHEET_HEADERS.Database_Mapel)
  var data = sheet.getDataRange().getValues()
  if (data.length < 2) throw new Error('Mapel ' + mapel + ' tidak ditemukan')
  var headers = data[0]
  var mapelIndex = _findHeaderIndex(headers, ['Mapel', 'Mata_Pelajaran', 'Mata Pelajaran', 'mapel'])
  var kelasIndex = _findHeaderIndex(headers, ['Kelas', 'kelas'])
  if (mapelIndex < 0) throw new Error('Struktur Database_Mapel tidak valid: kolom Mapel wajib ada')
  var targetMapel = _normalizeMapelKey(mapel)
  var hasKelasFilter = kelas !== undefined && kelas !== null
  var targetKelas = _normalizeMapelKey(kelas)
  for (var i = data.length - 1; i >= 1; i--) {
    if (_normalizeMapelKey(data[i][mapelIndex]) !== targetMapel) continue
    var rowKelas = kelasIndex >= 0 ? _normalizeMapelKey(data[i][kelasIndex]) : ''
    if (hasKelasFilter && rowKelas !== targetKelas) continue
    sheet.deleteRow(i + 1)
    return true
  }
  throw new Error('Mapel ' + mapel + ' tidak ditemukan')
}

function importMapel(rows) {
  var existing = getAllMapelEntries()
  var seen = {}
  for (var e = 0; e < existing.length; e++) {
    seen[_normalizeMapelKey(existing[e].kelas) + '|' + _normalizeMapelKey(existing[e].mapel)] = true
  }
  var added = 0
  for (var i = 0; i < rows.length; i++) {
    var nama = String(rows[i].mapel || rows[i].Mapel || rows[i].Mata_Pelajaran || rows[i]['Mata Pelajaran'] || rows[i].nama || '').trim()
    if (!nama) continue
    var kelas = String(rows[i].kelas || rows[i].Kelas || '').trim()
    var key = _normalizeMapelKey(kelas) + '|' + _normalizeMapelKey(nama)
    if (seen[key]) continue
    _appendMappedRow(SHEET_NAMES.MAPEL, { Kelas: kelas, Mapel: nama })
    seen[key] = true
    added++
  }
  return added
}

function isMapelRegisteredForKelas(kelas, mapel) {
  var entries = getAllMapelEntries()
  if (entries.length === 0) return { allowed: true, registryFilled: false }
  var targetMapel = _normalizeMapelKey(mapel)
  var targetKelas = _normalizeMapelKey(kelas)
  for (var i = 0; i < entries.length; i++) {
    var entry = entries[i]
    if (_normalizeMapelKey(entry.mapel) !== targetMapel) continue
    var entryKelas = _normalizeMapelKey(entry.kelas)
    if (!entryKelas || entryKelas === targetKelas) return { allowed: true, registryFilled: true }
  }
  return { allowed: false, registryFilled: true }
}

function validateMapelForKelas(kelas, mapel) {
  var check = isMapelRegisteredForKelas(kelas, mapel)
  if (check.allowed) return ''
  return 'Mapel "' + String(mapel || '').trim() + '" tidak terdaftar untuk kelas "' + String(kelas || '').trim() + '". Tambahkan di Manajemen Mata Pelajaran atau pilih mapel yang sesuai.'
}

// ── Hasil Penilaian ────────────────────────────────────

function simpanHasil(data) {
  _appendMappedRow(SHEET_NAMES.HASIL, {
    Timestamp: new Date(),
    NIS: data.nis || '',
    Nama_Siswa: data.namaSiswa || '',
    Kelas: data.kelas || '',
    Mapel: data.mapel || '',
    Hasil_OCR: data.hasilOCR || '',
    Skor_Analitik: data.skorAnalitik || '',
    Feedback_AI: data.feedbackAI || '',
    Rekomendasi: data.rekomendasi || '',
    Total_Skor: data.totalSkor || 0,
    Total_Maks: data.totalMaks || 0,
    Soal: data.soal || '',
  })
}

function getRiwayatHasil(limit) {
  limit = limit || 50
  var rows = _getDataRange(SHEET_NAMES.HASIL)
  var result = []
  for (var i = rows.length - 1; i >= 0 && result.length < limit; i--) {
    result.push({
      timestamp: rows[i]['Timestamp'],
      nis: String(rows[i]['NIS'] || '').trim(),
      namaSiswa: String(rows[i]['Nama_Siswa'] || '').trim(),
      kelas: String(rows[i]['Kelas'] || '').trim(),
      mapel: String(rows[i]['Mapel'] || '').trim(),
      hasilOCR: String(rows[i]['Hasil_OCR'] || '').trim(),
      skorAnalitik: String(rows[i]['Skor_Analitik'] || '').trim(),
      feedbackAI: String(rows[i]['Feedback_AI'] || '').trim(),
      rekomendasi: String(rows[i]['Rekomendasi'] || '').trim(),
      soal: String(rows[i]['Soal'] || '').trim(),
      totalSkor: Number(rows[i]['Total_Skor']) || 0,
      totalMaks: Number(rows[i]['Total_Maks']) || 0,
    })
  }
  return result
}

function getAllHasilByNis(nis) {
  var rows = _getDataRange(SHEET_NAMES.HASIL)
  var result = []
  for (var i = rows.length - 1; i >= 0; i--) {
    if (String(rows[i]['NIS'] || '').trim() !== String(nis).trim()) continue
    result.push({
      timestamp: rows[i]['Timestamp'],
      nis: String(rows[i]['NIS'] || '').trim(),
      namaSiswa: String(rows[i]['Nama_Siswa'] || '').trim(),
      kelas: String(rows[i]['Kelas'] || '').trim(),
      mapel: String(rows[i]['Mapel'] || '').trim(),
      hasilOCR: String(rows[i]['Hasil_OCR'] || '').trim(),
      skorAnalitik: String(rows[i]['Skor_Analitik'] || '').trim(),
      feedbackAI: String(rows[i]['Feedback_AI'] || '').trim(),
      rekomendasi: String(rows[i]['Rekomendasi'] || '').trim(),
      soal: String(rows[i]['Soal'] || '').trim(),
      totalSkor: Number(rows[i]['Total_Skor']) || 0,
      totalMaks: Number(rows[i]['Total_Maks']) || 0,
    })
  }
  return result
}

// ── Analisis Jawaban ───────────────────────────────────

function _normalizeAnswerText(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function _buildTrigramSet(text) {
  var set = {}
  if (!text) return set
  if (text.length < 3) {
    set[text] = true
    return set
  }
  for (var i = 0; i <= text.length - 3; i++) {
    set[text.substring(i, i + 3)] = true
  }
  return set
}

function _countKeys(object) {
  var count = 0
  for (var key in object) {
    if (Object.prototype.hasOwnProperty.call(object, key)) count++
  }
  return count
}

function _diceSimilarity(trigramsA, countA, trigramsB, countB) {
  if (!countA || !countB) return 0
  var intersection = 0
  for (var key in trigramsA) {
    if (Object.prototype.hasOwnProperty.call(trigramsA, key) && trigramsB[key]) intersection++
  }
  return (2 * intersection) / (countA + countB)
}

function _toBooleanIndication(value) {
  var text = String(value === undefined || value === null ? '' : value).trim().toLowerCase()
  return text === 'true' || text === 'ya' || text === 'yes' || text === '1'
}

function _safeParseArray(value) {
  if (Array.isArray(value)) return value
  try {
    var parsed = JSON.parse(String(value || '[]'))
    return Array.isArray(parsed) ? parsed : []
  } catch (e) {
    return []
  }
}

function _getLatestHasilRecords(kelasFilter, mapelFilter) {
  var rows = _getDataRange(SHEET_NAMES.HASIL)
  var latest = {}
  for (var i = rows.length - 1; i >= 0; i--) {
    var kelas = String(rows[i]['Kelas'] || '').trim()
    var mapel = String(rows[i]['Mapel'] || '').trim()
    var nis = String(rows[i]['NIS'] || '').trim()
    if (!nis || !kelas || !mapel) continue
    if (kelasFilter && kelas !== kelasFilter) continue
    if (mapelFilter && mapel !== mapelFilter) continue
    var key = [nis, kelas, mapel].join('|')
    if (latest[key]) continue
    latest[key] = {
      nis: nis,
      namaSiswa: String(rows[i]['Nama_Siswa'] || '').trim(),
      kelas: kelas,
      mapel: mapel,
      timestamp: rows[i]['Timestamp'] || '',
      hasilOCR: String(rows[i]['Hasil_OCR'] || '').trim(),
    }
  }
  var result = []
  for (var k in latest) {
    if (Object.prototype.hasOwnProperty.call(latest, k)) result.push(latest[k])
  }
  return result
}

function _upsertMappedRow(sheetName, keyFields, values) {
  var sheet = _ensureSheetColumns(sheetName) || _getSheet(sheetName, SHEET_HEADERS[sheetName])
  var expected = SHEET_HEADERS[sheetName] || []
  var lastColumn = Math.max(sheet.getLastColumn(), expected.length, 1)
  var headers = sheet.getRange(1, 1, 1, lastColumn).getValues()[0]

  var keyIndexes = []
  for (var i = 0; i < keyFields.length; i++) {
    var index = _findHeaderIndex(headers, [keyFields[i]])
    if (index < 0) throw new Error('Kolom ' + keyFields[i] + ' tidak ditemukan pada ' + sheetName)
    keyIndexes.push(index)
  }

  var data = sheet.getDataRange().getValues()
  var rowIndex = -1
  for (var r = 1; r < data.length; r++) {
    var match = true
    for (var k = 0; k < keyFields.length; k++) {
      if (String(data[r][keyIndexes[k]] || '').trim() !== String(values[keyFields[k]] || '').trim()) {
        match = false
        break
      }
    }
    if (match) {
      rowIndex = r + 1
      break
    }
  }

  var row = []
  for (var c = 0; c < lastColumn; c++) {
    row.push(rowIndex > 0 && data[rowIndex - 1][c] !== undefined ? data[rowIndex - 1][c] : '')
  }
  for (var key in values) {
    if (!Object.prototype.hasOwnProperty.call(values, key)) continue
    var col = _findHeaderIndex(headers, [key])
    if (col >= 0) row[col] = values[key]
  }

  if (rowIndex > 0) {
    sheet.getRange(rowIndex, 1, 1, lastColumn).setValues([row])
  } else {
    sheet.appendRow(row)
  }
  return rowIndex > 0
}

function analyzeAnswerSimilarity(kelasFilter, mapelFilter) {
  var latest = _getLatestHasilRecords(kelasFilter, mapelFilter)
  var prepared = []

  for (var i = 0; i < latest.length; i++) {
    var normalized = _normalizeAnswerText(latest[i].hasilOCR)
    var trigrams = _buildTrigramSet(normalized)
    prepared.push({
      record: latest[i],
      trigrams: trigrams,
      trigramCount: _countKeys(trigrams),
      matches: [],
    })
  }

  var groups = {}
  for (var j = 0; j < prepared.length; j++) {
    var groupKey = [prepared[j].record.kelas, prepared[j].record.mapel].join('|')
    if (!groups[groupKey]) groups[groupKey] = []
    groups[groupKey].push(prepared[j])
  }

  var pairs = []
  for (var key in groups) {
    if (!Object.prototype.hasOwnProperty.call(groups, key)) continue
    var group = groups[key]
    for (var a = 0; a < group.length; a++) {
      for (var b = a + 1; b < group.length; b++) {
        var score = _diceSimilarity(group[a].trigrams, group[a].trigramCount, group[b].trigrams, group[b].trigramCount)
        if (score < 0.9) continue
        var percentage = Math.round(score * 100)
        group[a].matches.push({
          nis: group[b].record.nis,
          nama: group[b].record.namaSiswa,
          persentase: percentage,
        })
        group[b].matches.push({
          nis: group[a].record.nis,
          nama: group[a].record.namaSiswa,
          persentase: percentage,
        })
        pairs.push({
          kelas: group[a].record.kelas,
          mapel: group[a].record.mapel,
          siswaA: { nis: group[a].record.nis, nama: group[a].record.namaSiswa },
          siswaB: { nis: group[b].record.nis, nama: group[b].record.namaSiswa },
          persentase: percentage,
        })
      }
    }
  }

  var flagged = 0
  for (var p = 0; p < prepared.length; p++) {
    var record = prepared[p].record
    var matches = prepared[p].matches
    matches.sort(function (left, right) { return right.persentase - left.persentase })
    if (matches.length > 0) flagged++
    _upsertMappedRow(SHEET_NAMES.ANALISIS, ['Kelas', 'Mapel', 'NIS'], {
      Timestamp_Analisis: new Date(),
      Kelas: record.kelas,
      Mapel: record.mapel,
      NIS: record.nis,
      Nama_Siswa: record.namaSiswa,
      Indikasi_Mencontek: matches.length > 0 ? 'Ya' : 'Tidak',
      Kemiripan_Tertinggi: matches.length > 0 ? matches[0].persentase : 0,
      Kemiripan: JSON.stringify(matches),
    })
  }

  return {
    analyzed: prepared.length,
    flagged: flagged,
    pairs: pairs,
  }
}

function _heuristicAIIndication(text) {
  var raw = String(text || '').trim()
  var lower = raw.toLowerCase()
  var ciri = []
  var score = 0

  if (raw.length < 40) {
    return {
      indikasiAI: false,
      keyakinan: 0,
      alasan: 'Teks jawaban terlalu pendek untuk dianalisis.',
      ciri: [],
    }
  }

  var bulletMatches = raw.match(/(^|\n)\s*(?:[-*\u2022]|\d+[.)])\s+/g) || []
  if (bulletMatches.length >= 3) {
    score += 25
    ciri.push('Struktur bullet/numbering rapi')
  }

  var transitions = ['selain itu', 'oleh karena itu', 'di sisi lain', 'lebih lanjut', 'kesimpulannya', 'dengan demikian', 'sebagai kesimpulan', 'sebagai tambahan']
  var transitionCount = 0
  for (var t = 0; t < transitions.length; t++) {
    if (lower.indexOf(transitions[t]) >= 0) transitionCount++
  }
  if (transitionCount >= 2) {
    score += 20
    ciri.push('Banyak transisi baku antar kalimat')
  }

  var cliches = ['di era digital saat ini', 'penting untuk diingat', 'bukan hanya', 'tetapi juga', 'krusial', 'esensial', 'komprehensif', 'secara keseluruhan', 'dalam konteks ini']
  var clicheCount = 0
  for (var c = 0; c < cliches.length; c++) {
    if (lower.indexOf(cliches[c]) >= 0) clicheCount++
  }
  if (clicheCount >= 2) {
    score += 20
    ciri.push('Frasa klise khas AI')
  } else if (clicheCount === 1) {
    score += 10
    ciri.push('Mengandung frasa klise AI')
  }

  var sentences = raw.split(/[.!?]+/).filter(function (sentence) { return sentence.trim().length > 0 })
  if (sentences.length >= 4) {
    var lengths = sentences.map(function (sentence) { return sentence.trim().length })
    var total = 0
    for (var l = 0; l < lengths.length; l++) total += lengths[l]
    var average = total / lengths.length
    var variance = 0
    for (var v = 0; v < lengths.length; v++) variance += Math.pow(lengths[v] - average, 2)
    variance = variance / lengths.length
    var deviation = Math.sqrt(variance)
    if (average > 0 && deviation / average < 0.25) {
      score += 15
      ciri.push('Panjang kalimat monoton')
    }
  }

  if (raw.length > 700 && score >= 25) {
    score += 10
    ciri.push('Penjelasan panjang dan umum')
  }

  var indicated = score >= 40
  var keyakinan = Math.min(95, score)
  var alasan = indicated
    ? 'Terdapat ' + ciri.length + ' ciri yang sering muncul pada jawaban AI: ' + ciri.join(', ') + '.'
    : 'Tidak cukup ciri yang mengarah pada penggunaan AI.'

  return {
    indikasiAI: indicated,
    keyakinan: keyakinan,
    alasan: alasan,
    ciri: ciri,
  }
}

function _normalizeAIResult(raw, record) {
  var indikasi = _toBooleanIndication(raw && raw.indikasiAI)
  var keyakinan = Number(raw && raw.keyakinan)
  if (!isFinite(keyakinan)) keyakinan = indikasi ? 70 : 0
  keyakinan = Math.max(0, Math.min(100, Math.round(keyakinan)))
  var ciri = raw && raw.ciri
  if (typeof ciri === 'string') ciri = [ciri]
  if (!Array.isArray(ciri)) ciri = []
  return {
    indikasiAI: indikasi,
    keyakinan: indikasi ? keyakinan : Math.min(keyakinan, 49),
    alasan: String((raw && raw.alasan) || '').trim(),
    ciri: ciri,
  }
}

function analyzeAIIndication(kelasFilter, mapelFilter) {
  var latest = _getLatestHasilRecords(kelasFilter, mapelFilter)
  var groups = {}
  for (var i = 0; i < latest.length; i++) {
    var groupKey = [latest[i].kelas, latest[i].mapel].join('|')
    if (!groups[groupKey]) groups[groupKey] = []
    groups[groupKey].push(latest[i])
  }

  var results = []
  var errors = []
  var analyzed = 0
  var flagged = 0
  var chunkSize = 6

  for (var key in groups) {
    if (!Object.prototype.hasOwnProperty.call(groups, key)) continue
    var group = groups[key]
    for (var start = 0; start < group.length; start += chunkSize) {
      var chunk = group.slice(start, start + chunkSize)
      var chunkResults = null
      try {
        chunkResults = deteksiIndikasiAI(chunk.map(function (record) {
          return {
            nis: record.nis,
            nama: record.namaSiswa,
            jawaban: record.hasilOCR,
          }
        }), chunk[0].kelas, chunk[0].mapel)
      } catch (err) {
        errors.push(err.message)
      }

      var resultByNis = {}
      if (Array.isArray(chunkResults)) {
        for (var r = 0; r < chunkResults.length; r++) {
          var resultNis = String(chunkResults[r].nis || '').trim()
          if (resultNis) resultByNis[resultNis] = chunkResults[r]
        }
      }

      for (var c = 0; c < chunk.length; c++) {
        var record = chunk[c]
        var normalized
        var metode
        if (resultByNis[record.nis]) {
          normalized = _normalizeAIResult(resultByNis[record.nis], record)
          metode = 'Gemini'
        } else {
          normalized = _heuristicAIIndication(record.hasilOCR)
          metode = 'Heuristik'
        }
        if (normalized.indikasiAI) flagged++
        analyzed++
        _upsertMappedRow(SHEET_NAMES.ANALISIS, ['Kelas', 'Mapel', 'NIS'], {
          Timestamp_Analisis: new Date(),
          Kelas: record.kelas,
          Mapel: record.mapel,
          NIS: record.nis,
          Nama_Siswa: record.namaSiswa,
          Indikasi_AI: normalized.indikasiAI ? 'Ya' : 'Tidak',
          Keyakinan_AI: normalized.keyakinan,
          Alasan_AI: normalized.alasan,
          Ciri_AI: JSON.stringify(normalized.ciri),
          Metode_AI: metode,
        })
        results.push({
          nis: record.nis,
          namaSiswa: record.namaSiswa,
          kelas: record.kelas,
          mapel: record.mapel,
          indikasiAI: normalized.indikasiAI,
          keyakinanAI: normalized.keyakinan,
          alasanAI: normalized.alasan,
          ciriAI: normalized.ciri,
          metodeAI: metode,
        })
      }
    }
  }

  return {
    analyzed: analyzed,
    flagged: flagged,
    results: results,
    errors: errors,
  }
}

function getAnalysisResults(kelasFilter, mapelFilter) {
  var rows = _getDataRange(SHEET_NAMES.ANALISIS)
  var result = []
  for (var i = 0; i < rows.length; i++) {
    var kelas = String(rows[i]['Kelas'] || '').trim()
    var mapel = String(rows[i]['Mapel'] || '').trim()
    var nis = String(rows[i]['NIS'] || '').trim()
    if (!nis) continue
    if (kelasFilter && kelas !== kelasFilter) continue
    if (mapelFilter && mapel !== mapelFilter) continue
    result.push({
      key: [nis, kelas, mapel].join('|'),
      nis: nis,
      namaSiswa: String(rows[i]['Nama_Siswa'] || '').trim(),
      kelas: kelas,
      mapel: mapel,
      timestampAnalisis: rows[i]['Timestamp_Analisis'] || '',
      indikasiAI: _toBooleanIndication(rows[i]['Indikasi_AI']),
      keyakinanAI: Number(rows[i]['Keyakinan_AI']) || 0,
      alasanAI: String(rows[i]['Alasan_AI'] || '').trim(),
      ciriAI: _safeParseArray(rows[i]['Ciri_AI']),
      metodeAI: String(rows[i]['Metode_AI'] || '').trim(),
      indikasiMencontek: _toBooleanIndication(rows[i]['Indikasi_Mencontek']),
      kemiripanTertinggi: Number(rows[i]['Kemiripan_Tertinggi']) || 0,
      kemiripan: _safeParseArray(rows[i]['Kemiripan']),
    })
  }
  return result
}
