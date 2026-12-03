/**
 * GeminiService — Ekstraksi teks & penilaian jawaban via Gemini 1.5 Flash
 *
 * Support: teks + gambar (multimodal inline)
 */

var GEMINI_API_ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent'

function _callGemini(payload) {
  var apiKey = CONFIG.GEMINI_API_KEY
  if (!apiKey) throw new Error('GEMINI_API_KEY belum dikonfigurasi')

  var options = {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify(payload),
    muteHttpExceptions: true,
  }

  var url = GEMINI_API_ENDPOINT + '?key=' + encodeURIComponent(apiKey)
  var response = UrlFetchApp.fetch(url, options)
  var result = JSON.parse(response.getContentText())

  if (result.error) {
    throw new Error('Gemini API error: ' + (result.error.message || JSON.stringify(result.error)))
  }

  var text = ''
  if (
    result.candidates &&
    result.candidates[0] &&
    result.candidates[0].content &&
    result.candidates[0].content.parts &&
    result.candidates[0].content.parts.length > 0
  ) {
    text = result.candidates[0].content.parts[0].text || ''
  }

  return text
}

function _extractJson(text) {
  var jsonStr = text.trim()
  var jsonMatch = jsonStr.match(/```(?:json)?\s*([\s\S]*?)```/)
  if (jsonMatch) {
    jsonStr = jsonMatch[1].trim()
  }

  var parsed
  try {
    parsed = JSON.parse(jsonStr)
  } catch (e) {
    var trimmed = jsonStr.trim()
    var fallbackMatch = trimmed.charAt(0) === '['
      ? jsonStr.match(/\[[\s\S]*\]/)
      : jsonStr.match(/\{[\s\S]*\}/)
    if (fallbackMatch) {
      try {
        parsed = JSON.parse(fallbackMatch[0])
      } catch (e2) {
        throw new Error('Gagal memproses respons AI: format JSON tidak valid')
      }
    } else {
      throw new Error('Gagal memproses respons AI: format JSON tidak valid')
    }
  }
  return parsed
}

function extractTextFromImage(images) {
  if (!Array.isArray(images)) images = [{ data: images, mimeType: 'image/jpeg' }]
  var parts = [{
    text: 'Ekstrak semua teks yang tertulis pada seluruh gambar lembar jawaban berikut. Gambar disusun berurutan sesuai nomor halaman. Tulis persis seperti yang terlihat, termasuk ejaan dan angka, serta pertahankan urutan teks per halaman.',
  }]
  for (var i = 0; i < images.length; i++) {
    var image = images[i]
    var cleanImage = String(image.data || '')
    if (cleanImage.indexOf(',') > -1) cleanImage = cleanImage.split(',')[1]
    parts.push({ text: 'Halaman ' + (i + 1) + (image.fileName ? ' (' + image.fileName + ')' : '') + ':' })
    parts.push({
      inlineData: {
        mimeType: image.mimeType || 'image/jpeg',
        data: cleanImage,
      },
    })
  }

  var payload = {
    contents: [{
      parts: parts,
    }],
    generationConfig: {
      temperature: 0.1,
      maxOutputTokens: 2048,
    },
  }

  var text = _callGemini(payload)

  if (!text.trim()) {
    throw new Error('Tidak dapat mengekstrak teks dari gambar. Pastikan gambar jelas dan terbaca.')
  }

  return text.trim()
}

function _formatRubrik(rubrik) {
  var lines = []
  for (var i = 0; i < rubrik.aspek.length; i++) {
    var a = rubrik.aspek[i]
    lines.push('Aspek #' + (i + 1) + ': ' + a.nama)
    lines.push('  Skor 4 (Sangat Baik): ' + a.skor_4)
    lines.push('  Skor 3 (Baik): ' + a.skor_3)
    lines.push('  Skor 2 (Cukup): ' + a.skor_2)
    lines.push('  Skor 1 (Kurang): ' + a.skor_1)
  }
  return lines.join('\n')
}

function formatDaftarSoal(daftarSoal) {
  if (!daftarSoal || daftarSoal.length === 0) return ''

  var batasKarakter = 1500
  var uraian = []
  var pg = []

  for (var i = 0; i < daftarSoal.length; i++) {
    var item = daftarSoal[i]
    var teks = String(item.soal || '').trim()
    if (!teks) continue
    if (teks.length > batasKarakter) teks = teks.slice(0, batasKarakter) + '...'
    var baris = item.nomor + '. ' + teks
    if (item.tipe === 'Uraian') uraian.push(baris)
    else pg.push(baris)
  }

  var lines = []
  if (uraian.length > 0) {
    lines.push('[Soal Uraian]')
    lines = lines.concat(uraian)
  }
  if (pg.length > 0) {
    if (lines.length > 0) lines.push('')
    lines.push('[Soal Pilihan Ganda - hanya konteks]')
    lines = lines.concat(pg)
  }
  return lines.join('\n')
}

function nilaiJawaban(ocrText, rubrik, siswa, mapel, daftarSoal) {
  var teksSoal = formatDaftarSoal(daftarSoal)
  var prompt = [
    'Anda adalah asisten penilaian jawaban siswa yang ahli dan objektif.',
    'Tugas Anda adalah menilai jawaban siswa berdasarkan rubrik dan teks soal yang diberikan.',
    '',
    '--- DATA SISWA ---',
    'Nama: ' + siswa.nama,
    'Kelas: ' + rubrik.kelas,
    'Mata Pelajaran: ' + mapel,
    '',
    '--- RUBRIK PENILAIAN ---',
    _formatRubrik(rubrik),
    '',
  ]

  if (teksSoal) {
    prompt.push('--- SOAL / PERTANYAAN ---')
    prompt.push(teksSoal)
    prompt.push('')
  }

  prompt = prompt.concat([
    '--- JAWABAN SISWA (HASIL OCR) ---',
    ocrText,
    '',
    '--- INSTRUKSI ---',
    '1. Untuk setiap aspek penilaian, pilih skor 1-4 berdasarkan deskriptor rubrik yang PALING SESUAI dengan jawaban siswa.',
    '2. Berikan deskriptor yang sesuai untuk skor yang dipilih.',
    '3. Berikan feedback singkat, padat, dan membangun untuk setiap aspek.',
    '4. Berikan rekomendasi keseluruhan untuk perbaikan siswa.',
    '5. Jika teks tidak terbaca atau tidak relevan, berikan skor 1 dengan catatan.',
  ])

  if (teksSoal) {
    prompt = prompt.concat([
      '6. Gunakan teks soal sebagai konteks utama saat menilai jawaban uraian.',
      '7. Pastikan jawaban siswa benar-benar menjawab pertanyaan yang dimaksud. Jika jawaban tidak relevan dengan soal, turunkan skor.',
      '8. Soal pilihan ganda hanya disertakan sebagai konteks. Jangan menilai pilihan ganda di sini; pilihan ganda dinilai terpisah menggunakan kunci jawaban.',
    ])
  }

  prompt = prompt.concat([
    '',
    '--- FORMAT RESPON (JSON) ---',
    'Respond with valid JSON only (no markdown formatting):',
    '{',
    '  "skorAnalitik": [',
    '    {',
    '      "aspek": "Nama Aspek",',
    '      "skor": 4,',
    '      "deskriptor": "Deskriptor sesuai rubrik",',
    '      "feedback": "Feedback singkat untuk aspek ini"',
    '    }',
    '  ],',
    '  "feedbackAI": "Ringkasan feedback keseluruhan dalam format poin-poin",',
    '  "rekomendasi": "Rekomendasi perbaikan untuk siswa"',
    '}',
  ]).join('\n')

  var payload = {
    contents: [{
      parts: [{ text: prompt }],
    }],
    generationConfig: {
      temperature: 0.2,
      topP: 0.8,
      topK: 40,
      maxOutputTokens: 4096,
    },
  }

  var rawText = _callGemini(payload)
  if (!rawText.trim()) {
    throw new Error('Gemini tidak memberikan respons. Coba lagi.')
  }

  var parsed = _extractJson(rawText)

  var skorAnalitik = parsed.skorAnalitik || []
  var totalSkor = 0
  var totalMaks = skorAnalitik.length * 4

  for (var i = 0; i < skorAnalitik.length; i++) {
    var s = skorAnalitik[i]
    s.skor = Math.max(1, Math.min(4, Number(s.skor) || 1))
    s.skorMaks = 4
    totalSkor += s.skor
  }

  return {
    skorAnalitik: skorAnalitik,
    totalSkor: totalSkor,
    totalMaks: totalMaks,
    feedbackAI: String(parsed.feedbackAI || '').trim(),
    rekomendasi: String(parsed.rekomendasi || '').trim(),
  }
}

function deteksiIndikasiAI(daftarJawaban, kelas, mapel) {
  if (!daftarJawaban || daftarJawaban.length === 0) return []

  var kriteria = [
    '1. Pola struktur dan format:',
    '   - Terlalu rapi dan sistematis: bullet points, penomoran, atau subjudul simetris bahkan untuk pertanyaan sederhana.',
    '   - Struktur paragraf kaku: pembuka merangkum topik, isi terbagi rata, penutup menyimpulkan ulang.',
    '   - Sering memakai transisi baku: "Selain itu", "Oleh karena itu", "Di sisi lain", "Lebih lanjut", "Kesimpulannya".',
    '2. Pilihan kata dan gaya bahasa:',
    '   - Frasa klise khas AI: "Di era digital saat ini...", "Penting untuk diingat bahwa...", "Bukan hanya X, tetapi juga Y", kata seperti krusial, esensial, komprehensif.',
    '   - Ritme kalimat monoton dan panjangnya cenderung rata.',
    '   - Sangat sopan dan diplomatis, selalu menampilkan sisi positif dan negatif secara seimbang.',
    '3. Kedalaman isi:',
    '   - Terlalu umum/surface-level, kurang detail teknis atau contoh nyata.',
    '   - Minim pengalaman pribadi, emosi tulus, referensi budaya lokal, atau humor yang mengalir alami.',
    '   - Terlalu banyak basa-basi/over-explaining sebelum masuk inti jawaban.',
  ].join('\n')

  var jawabanTeks = []
  for (var i = 0; i < daftarJawaban.length; i++) {
    var item = daftarJawaban[i]
    var teks = String(item.jawaban || '').trim()
    if (teks.length > 3000) teks = teks.slice(0, 3000) + '...'
    jawabanTeks.push('--- SISWA ' + (i + 1) + ' ---')
    jawabanTeks.push('NIS: ' + String(item.nis || ''))
    jawabanTeks.push('Nama: ' + String(item.nama || ''))
    jawabanTeks.push('Jawaban:')
    jawabanTeks.push(teks || '(kosong)')
    jawabanTeks.push('')
  }

  var prompt = [
    'Anda adalah analis gaya tulisan yang bertugas mendeteksi indikasi jawaban yang dihasilkan atau dibantu AI.',
    'Kelas: ' + kelas,
    'Mata Pelajaran: ' + mapel,
    '',
    'Gunakan tanda-tanda berikut:',
    kriteria,
    '',
    '--- JAWABAN SISWA ---',
    jawabanTeks.join('\n'),
    '',
    '--- INSTRUKSI ---',
    '1. Nilai setiap jawaban secara konservatif. Tandai indikasiAI=true hanya jika ada minimal dua ciri kuat yang muncul bersamaan.',
    '2. Jangan menuduh pasti; ini hanya indikasi untuk ditinjau guru.',
    '3. keyakinan adalah angka 0-100.',
    '4. alasan harus singkat dan merujuk pada ciri yang terlihat.',
    '5. ciri berisi daftar ciri yang terdeteksi.',
    '',
    '--- FORMAT RESPON (JSON) ---',
    'Kembalikan hanya JSON valid tanpa markdown:',
    '[',
    '  {',
    '    "nis": "NIS siswa",',
    '    "indikasiAI": true,',
    '    "keyakinan": 80,',
    '    "alasan": "Alasan singkat",',
    '    "ciri": ["ciri 1", "ciri 2"]',
    '  }',
    ']',
  ].join('\n')

  var payload = {
    contents: [{
      parts: [{ text: prompt }],
    }],
    generationConfig: {
      temperature: 0.1,
      topP: 0.8,
      maxOutputTokens: 4096,
    },
  }

  var rawText = _callGemini(payload)
  if (!rawText.trim()) {
    throw new Error('Gemini tidak memberikan respons untuk analisis indikasi AI.')
  }

  var parsed = _extractJson(rawText)
  if (Array.isArray(parsed)) return parsed
  if (parsed && Array.isArray(parsed.results)) return parsed.results
  return []
}
