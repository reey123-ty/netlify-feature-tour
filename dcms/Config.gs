/**
 * DCMS - Developer Construction Monitoring System
 * Config.gs - Central configuration, sheet schema, and constants.
 *
 * All sheet names, column definitions and Drive folder names live here so the
 * rest of the codebase can reference them by key instead of magic strings.
 */

// ID of the Spreadsheet that acts as the database.
// Leave empty to use the spreadsheet the script is bound to (getActiveSpreadsheet).
var SPREADSHEET_ID = '';

// Root Drive folder name for all uploaded files.
var DRIVE_ROOT = 'Developer Monitoring';

// How long (in seconds) a login session token stays valid.
var SESSION_TTL_SECONDS = 60 * 60 * 8; // 8 hours

// Sheet names.
var SHEETS = {
  SETTING: 'SETTING',
  USER: 'USER',
  PROJECT: 'PROJECT',
  UNIT: 'UNIT',
  MASTER_TAHAP: 'MASTER_TAHAP',
  PROGRESS: 'PROGRESS',
  FOTO_PROGRESS: 'FOTO_PROGRESS',
  TARGET_MINGGUAN: 'TARGET_MINGGUAN',
  QC: 'QC',
  KOMPLAIN: 'KOMPLAIN',
  KOMPLAIN_FOTO: 'KOMPLAIN_FOTO',
  KOMPLAIN_RESPON: 'KOMPLAIN_RESPON',
  GARANSI: 'GARANSI',
  LOG_AKTIVITAS: 'LOG_AKTIVITAS'
};

// Column headers per sheet. Order matters and matches the blueprint.
var SCHEMA = {
  SETTING: ['ID', 'NamaPerusahaan', 'Alamat', 'Logo', 'NoWA', 'Email'],
  USER: ['UserID', 'Nama', 'Email', 'NoHP', 'Password', 'Role', 'Status'],
  PROJECT: ['ProjectID', 'NamaProyek', 'Lokasi', 'TanggalMulai', 'TargetSelesai', 'JumlahUnit', 'Status'],
  UNIT: ['UnitID', 'ProjectID', 'Blok', 'Nomor', 'Type', 'LuasTanah', 'LuasBangunan',
    'NamaKonsumen', 'NoHPKonsumen', 'TanggalBooking', 'TargetSerahTerima', 'Status'],
  MASTER_TAHAP: ['TahapID', 'NamaTahap', 'Bobot'],
  PROGRESS: ['ProgressID', 'Tanggal', 'ProjectID', 'UnitID', 'TahapID', 'ProgressPersen',
    'Keterangan', 'UserInput', 'Timestamp'],
  FOTO_PROGRESS: ['FotoID', 'ProgressID', 'DriveFileID', 'DriveURL', 'Latitude', 'Longitude', 'Tanggal', 'Jam'],
  TARGET_MINGGUAN: ['TargetID', 'UnitID', 'MingguKe', 'TargetPekerjaan', 'TargetPersen', 'RealisasiPersen', 'Status'],
  QC: ['QCID', 'UnitID', 'ItemQC', 'Status', 'Catatan', 'Tanggal'],
  KOMPLAIN: ['TicketID', 'UnitID', 'Tanggal', 'NamaKonsumen', 'Kategori', 'Deskripsi', 'Status'],
  KOMPLAIN_FOTO: ['FotoID', 'TicketID', 'Jenis', 'DriveURL', 'Tanggal'],
  KOMPLAIN_RESPON: ['ResponID', 'TicketID', 'Tanggal', 'Petugas', 'Respon'],
  GARANSI: ['GaransiID', 'UnitID', 'TanggalMulai', 'TanggalBerakhir', 'Status'],
  LOG_AKTIVITAS: ['LogID', 'User', 'Aktivitas', 'Tanggal', 'Jam']
};

// Allowed roles.
var ROLES = {
  OWNER: 'OWNER',
  MANAGER: 'MANAGER',
  PENGAWAS: 'PENGAWAS',
  CS: 'CS',
  KONSUMEN: 'KONSUMEN'
};

// Unit lifecycle status values.
var UNIT_STATUS = {
  BELUM_MULAI: 'Belum Mulai',
  PROSES: 'Proses',
  SELESAI: 'Selesai',
  DISERAHTERIMAKAN: 'Diserahterimakan'
};

// Complaint lifecycle status values.
var KOMPLAIN_STATUS = ['OPEN', 'IN PROGRESS', 'PENDING', 'DONE', 'CLOSED'];

// QC result status values.
var QC_STATUS = ['LULUS', 'REVISI'];

// Default construction stages (used when seeding MASTER_TAHAP).
var DEFAULT_TAHAP = [
  ['Pondasi', 10], ['Sloof', 10], ['Kolom', 10], ['Ring Balok', 10],
  ['Dinding', 15], ['Atap', 15], ['Plester', 10], ['Keramik', 5],
  ['Cat', 5], ['MEP', 5], ['Finishing', 5]
];

// Sub-folders created under the Drive root.
var DRIVE_FOLDERS = ['Progress', 'Complaint', 'QC', 'Site Plan', 'Laporan', 'Dokumentasi Drone'];
