# DCMS — Developer Construction Monitoring System

Sistem monitoring pembangunan perumahan berbasis **Google Apps Script + Google
Sheets + Google Drive**. Owner, Project Manager, Pengawas Lapangan, Customer
Service, dan Konsumen dapat memantau progres pembangunan secara realtime dari
web/HP.

## Arsitektur

```
User → Web App (HTML Service) → Google Apps Script → Google Sheets → Google Drive
```

- **Database:** Google Sheets (14 sheet, lihat `Config.gs`)
- **File storage:** Google Drive (`Developer Monitoring/…`)
- **Backend:** Apps Script (`.gs`)
- **Frontend:** Single Page App (`Index.html` + partial `Styles`, `JavaScript`, `Pages`)
- **Notifikasi:** Gmail (MailApp)

## Struktur file

| File | Isi |
|------|-----|
| `Config.gs` | Nama sheet, skema kolom, role, status, master tahap, folder Drive |
| `Database.gs` | Data-access layer generik untuk Sheets (read/insert/update/delete, auto-ID) |
| `Utils.gs` | Timestamp, hashing password, logging, Drive, watermark, GPS, envelope |
| `Setup.gs` | `setupDcms()` — buat semua sheet, seed master data, admin, folder Drive |
| `Auth.gs` | `login` / `logout` / sesi / RBAC / `createUser` |
| `Projects.gs` | CRUD proyek + progres agregat |
| `Units.gs` | CRUD unit, cari/filter, `getUnitDetail` (timeline, galeri, QC, komplain, garansi) |
| `Progress.gs` | Input progres, **auto weighted calculation**, upload foto (GPS + watermark) |
| `QC.gs` | Checklist Quality Control (LULUS/REVISI) |
| `Complaint.gs` | Tiket komplain, foto before/after, respon, close |
| `Dashboard.gs` | KPI widget + grafik bulanan |
| `Report.gs` | Generate laporan PDF (mingguan/bulanan/tahunan), Garansi, Target Mingguan |
| `Setting.gs` | Profil perusahaan + data Site Plan interaktif |
| `Code.gs` | `doGet`, `include`, `getBootstrap` (entrypoint Web App) |
| `*.html` | Frontend SPA |

## Cara deploy

### Opsi A — clasp (disarankan)

```bash
npm install -g @google/clasp
clasp login
clasp create --type webapp --title "DCMS" --rootDir ./dcms
clasp push
```

Lalu buka project di editor Apps Script:

1. Buat / pilih Spreadsheet sebagai database. Jika project **bound** ke
   spreadsheet, biarkan `SPREADSHEET_ID` kosong di `Config.gs`. Jika
   **standalone**, isi `SPREADSHEET_ID` dengan ID spreadsheet Anda.
2. Jalankan fungsi `setupDcms()` sekali (Run ▶). Ini membuat semua sheet,
   master tahap (total bobot 100%), folder Drive, dan akun admin default.
3. **Deploy → New deployment → Web app**, execute as *Me*, access *Anyone*.
4. Buka URL Web App.

### Opsi B — manual

Salin tiap file `.gs` dan `.html` ke editor Apps Script (script.google.com),
lalu ikuti langkah 1–4 di atas.

## Login default

```
Email    : admin@dcms.local
Password : admin123   (role OWNER)
```

Ganti password / buat user lain lewat `createUser()` atau langsung di sheet
`USER` (kolom `Password` menyimpan SHA-256 bersalt — gunakan `hashPassword_()`).

## Role & akses

| Role | Akses utama |
|------|-------------|
| OWNER | Semua: proyek, unit, progres, laporan, komplain, setting |
| MANAGER | Monitoring, approve progres & komplain |
| PENGAWAS | Input progres, upload foto/video, QC, laporan |
| CS | Kelola & tanggapi komplain |
| KONSUMEN | Lihat progres unit, galeri, kirim & lacak komplain |

## Fitur otomatis

- **Auto timestamp** — setiap input menyimpan tanggal, jam, user (`LOG_AKTIVITAS`).
- **Auto GPS** — koordinat foto disimpan saat upload (diambil dari browser).
- **Auto watermark** — nama proyek, unit, tanggal & jam pada foto progres.
- **Auto progress calculation** — progres unit = Σ(bobot tahap × % tahap) / total
  bobot. Pengawas tidak menginput persen total secara manual.
- **Auto report PDF** — `generateReport()` menghasilkan PDF di folder *Laporan*.
- **Auto email** — notifikasi progres baru, komplain baru, komplain selesai.
- **Auto dashboard** — KPI & grafik dihitung realtime dari data terbaru.

## Catatan keamanan

- Sesi disimpan server-side di `CacheService` dengan token opaque (TTL 8 jam).
- Password di-hash SHA-256 + salt; jangan simpan plaintext.
- Untuk produksi, pertimbangkan salt per-user dan rate limiting login.
