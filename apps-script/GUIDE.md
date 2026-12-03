# Panduan Setup Backend Google Apps Script

## 1. Buat Google Sheets

1. Buka [Google Sheets](https://sheets.google.com) dan buat spreadsheet baru
2. Rename spreadsheet (contoh: "Sipanda - Data Penilaian")
3. Aplikasi akan membuat tab yang belum ada secara otomatis. Tab utama yang perlu disiapkan:

### Tab 1: `Database_Siswa`
| NIS | Nama_Siswa | Kelas | Email |
|---|---|---|---|
| 2024001 | Ahmad Fauzi | X-A | ahmad@sekolah.sch.id |
| 2024002 | Siti Nurhaliza | X-A | siti@sekolah.sch.id |

### Tab 2: `Database_Rubrik`
| Kelas | Mapel | Aspek_Penilaian | Skor_4 | Skor_3 | Skor_2 | Skor_1 |
|---|---|---|---|---|---|---|
| X-A | Bahasa Indonesia | Tata Bahasa | Penggunaan tata bahasa sangat tepat... | Penggunaan tata bahasa tepat... | ... | ... |
| X-A | Bahasa Indonesia | Kosakata | ... | ... | ... | ... |

*(satu baris per aspek penilaian)*

### Tab 3: `Database_Soal`
| Kelas | Mapel | No_Soal | Kunci_Jawaban | Tipe_Soal | Soal |
|---|---|---|---|---|---|
| X-A | Matematika | 1 | A | PG | Berapa hasil 12 x 8? |
| X-A | Matematika | 2 | | Uraian | Jelaskan langkah menyelesaikan persamaan linear. |

- `Kelas` boleh kosong untuk soal yang berlaku di semua kelas.
- `Tipe_Soal` berisi `PG` atau `Uraian`. Baris lama tanpa `Tipe_Soal` dianggap `PG`.
- `Kunci_Jawaban` wajib untuk `PG` (A-E), boleh kosong untuk `Uraian`.
- `Soal` berisi teks pertanyaan. Teks ini dikirim ke AI sebagai konteks penilaian uraian.
- Kolom `Tipe_Soal` dan `Soal` ditambahkan otomatis di akhir bila sheet lama belum memilikinya.

### Tab 4: `Hasil_Penilaian`
| Timestamp | NIS | Nama_Siswa | Kelas | Mapel | Hasil_OCR | Skor_Analitik | Feedback_AI | Rekomendasi | Total_Skor | Total_Maks | Soal |
|---|---|---|---|---|---|---|---|---|---|---|---|

Kolom `Soal` menyimpan teks soal yang dipakai saat penilaian dan ditambahkan otomatis bila belum ada.

### Tab 5: `Analisis_Jawaban`
| Timestamp_Analisis | Kelas | Mapel | NIS | Nama_Siswa | Indikasi_AI | Keyakinan_AI | Alasan_AI | Ciri_AI | Metode_AI | Indikasi_Mencontek | Kemiripan_Tertinggi | Kemiripan |
|---|---|---|---|---|---|---|---|---|---|---|---|---|

Tab ini dibuat otomatis dan menyimpan hasil analisis dari halaman **Nilai Akhir**:

- `Indikasi_AI` diisi `Ya`/`Tidak` berdasarkan deteksi gaya tulisan AI (Gemini, dengan fallback heuristik).
- `Indikasi_Mencontek` diisi `Ya`/`Tidak` bila ada jawaban lain dengan kemiripan 90–100%.
- `Kemiripan` berisi JSON daftar siswa yang mirip beserta persentasenya.
- Label pada aplikasi memakai istilah **terindikasi** agar guru tetap memverifikasi hasilnya.

### Tab 6: `Database_Kelas`
| Kelas |
|---|
| X-A |
| XI-IPA-1 |

### Tab 7: `Database_Mapel`
| Kelas | Mapel |
|---|---|
| X-A | Matematika |
| XI-IPA-1 | Fisika |
|  | Bahasa Indonesia |

- `Kelas` boleh kosong. Baris dengan kelas kosong berlaku untuk **semua kelas** (global).
- Mapel berkelas hanya muncul di dropdown kelas tersebut saat penilaian, sehingga mengurangi salah pilih mapel.
- Kolom `Kelas` ditambahkan otomatis di akhir bila sheet lama baru memiliki kolom `Mapel`.
- Bila `Database_Mapel` sudah berisi data, backend menolak penilaian dengan mapel yang tidak terdaftar untuk kelas terpilih. Jika sheet masih kosong, penilaian tetap diizinkan agar alur lama tidak terblokir.

4. Copy `SPREADSHEET_ID` dari URL: `https://docs.google.com/spreadsheets/d/ **INI-ID-NYA** /edit`

---

## 2. Dapatkan API Keys

### Google Cloud Vision API
1. Buka [Google Cloud Console](https://console.cloud.google.com)
2. Buat project baru (atau pilih existing)
3. **Enable APIs** → cari "Cloud Vision API" → Enable
4. **Credentials** → Buat API Key
5. **Restrict key** → pilih "Cloud Vision API" untuk keamanan

### Google Gemini API
1. Buka [Google AI Studio](https://aistudio.google.com)
2. Klik **Get API Key**
3. Buat API Key baru
4. Copy key tersebut

---

## 3. Setup Google Apps Script

### Opsi A: Melalui Editor Online (Rekomendasi)

1. Buka [script.google.com](https://script.google.com)
2. Klik **New project**
3. Rename project menjadi "Sipanda Backend"
4. Copy-paste konten file `.gs` dari folder `apps-script/`:

   | File GAS | Konten |
   |---|---|
   | `Code.gs` | Main entry point |
   | `SheetsService.gs` | Operasi database |
   | `GeminiService.gs` | OCR & Google Gemini AI |

5. **appsscript.json** — Klik menu `View > Show manifest file`, paste konten `appsscript.json`

### Opsi B: Menggunakan `clasp` (Command Line)

```bash
npm install -g @google/clasp
clasp login
clasp create --type webapp --title "Sipanda Backend"
# Copy file .gs dan appsscript.json ke folder
clasp push
```

---

## 4. Konfigurasi Script Properties

Di editor Apps Script:
1. Klik menu **File > Project properties > Script properties**
2. Tambahkan 3 properti:

| Key | Value |
|---|---|
| `SPREADSHEET_ID` | ID Google Sheets (dari URL) |
| `GEMINI_API_KEY` | API Key Gemini dari Google AI Studio |
| `CLOUD_VISION_API_KEY` | API Key Cloud Vision dari Google Cloud Console |

Atau bisa via kode (jalankan sekali di editor):
```javascript
function setupConfig() {
  PropertiesService.getScriptProperties().setProperties({
    SPREADSHEET_ID: 'masukkan_id_sheet',
    GEMINI_API_KEY: 'masukkan_gemini_key',
    CLOUD_VISION_API_KEY: 'masukkan_vision_key',
  })
}
```

---

## 5. Deploy Web App

1. Klik **Deploy > New deployment**
2. Pilih type: **Web app**
3. Set:
   - **Execute as**: `Me` (email Anda)
   - **Who has access**: `Anyone`
4. Klik **Deploy**
5. **Copy URL Web App** — ini adalah `VITE_GAS_URL`

---

## 6. Hubungkan ke Frontend

1. Buka folder `frontend/`
2. Buat file `.env`:

```env
VITE_GAS_URL=https://script.google.com/macros/s/.../exec
```

3. Jalankan frontend:

```bash
cd frontend
npm run dev
```

---

## Testing

Test koneksi dengan curl:

```bash
curl -X POST "URL_WEB_APP" \
  -H "Content-Type: text/plain" \
  -d '{"action":"getAllSiswa"}'
```

Response sukses:
```json
{
  "success": true,
  "data": [
    { "NIS": "2024001", "Nama_Siswa": "Ahmad Fauzi", "Kelas": "X-A" }
  ]
}
```

---

## Troubleshooting

| Masalah | Solusi |
|---|---|
| `Spreadsheet ID not found` | Pastikan SPREADSHEET_ID benar |
| `Sheet "..." tidak ditemukan` | Pastikan nama tab sheets PERSIS (case-sensitive, spasi) |
| `Cloud Vision API error` | Pastikan API Key sudah di-restrict dan Vision API sudah di-enable |
| `Gemini API error` | Pastikan GEMINI_API_KEY valid dan kuota tidak habis |
| `CORS error` | Frontend menggunakan `Content-Type: text/plain` untuk menghindari preflight |
| `401 Unauthorized` | Pastikan web app di-deploy dengan "Anyone" access |
