/**
 * Setup.gs - One-time initialization. Run setupDcms() from the Apps Script
 * editor (or via the custom menu) to create all sheets, seed master data and
 * build the Drive folder structure.
 */

/** Adds a custom menu when the spreadsheet is opened. */
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('DCMS')
    .addItem('Setup / Initialize', 'setupDcms')
    .addItem('Seed Demo Data', 'seedDemoData')
    .addToUi();
}

/** Creates every sheet with its header row and seeds defaults. */
function setupDcms() {
  Object.keys(SHEETS).forEach(function (key) {
    var name = SHEETS[key];
    var sheet = getSheet_(name);
    // Ensure header row exists/matches.
    var headers = SCHEMA[name];
    if (headers) {
      sheet.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
      sheet.setFrozenRows(1);
    }
  });

  seedSetting_();
  seedMasterTahap_();
  seedAdminUser_();
  getDriveRoot_(); // create Drive structure

  return 'DCMS initialized: sheets, master data, admin user and Drive folders are ready.';
}

/** Seeds the company SETTING row if empty. */
function seedSetting_() {
  if (readAll_(SHEETS.SETTING).length === 0) {
    insert_(SHEETS.SETTING, {
      ID: 'SET001',
      NamaPerusahaan: 'Developer Monitoring',
      Alamat: '-',
      Logo: '',
      NoWA: '',
      Email: Session.getActiveUser().getEmail() || ''
    });
  }
}

/** Seeds the 11 default construction stages, totalling 100%. */
function seedMasterTahap_() {
  if (readAll_(SHEETS.MASTER_TAHAP).length === 0) {
    DEFAULT_TAHAP.forEach(function (t, i) {
      insert_(SHEETS.MASTER_TAHAP, {
        TahapID: 'T' + ('00' + (i + 1)).slice(-2),
        NamaTahap: t[0],
        Bobot: t[1]
      });
    });
  }
}

/** Seeds a default OWNER account: admin@dcms.local / admin123. */
function seedAdminUser_() {
  if (readAll_(SHEETS.USER).length === 0) {
    insert_(SHEETS.USER, {
      UserID: 'U0001',
      Nama: 'Administrator',
      Email: 'admin@dcms.local',
      NoHP: '',
      Password: hashPassword_('admin123'),
      Role: ROLES.OWNER,
      Status: 'AKTIF'
    });
  }
}

/** Optional: seeds a small demo project/unit/progress set for testing. */
function seedDemoData() {
  setupDcms();

  var pid = nextId_(SHEETS.PROJECT, 'ProjectID', 'PRJ');
  insert_(SHEETS.PROJECT, {
    ProjectID: pid, NamaProyek: 'Green Valley Residence', Lokasi: 'Bandung',
    TanggalMulai: '2026-01-10', TargetSelesai: '2026-12-20', JumlahUnit: 3, Status: 'Aktif'
  });

  ['A01', 'A02', 'A03'].forEach(function (no, i) {
    var uid = nextId_(SHEETS.UNIT, 'UnitID', 'UNT');
    insert_(SHEETS.UNIT, {
      UnitID: uid, ProjectID: pid, Blok: 'A', Nomor: no, Type: '36/72',
      LuasTanah: 72, LuasBangunan: 36, NamaKonsumen: 'Konsumen ' + (i + 1),
      NoHPKonsumen: '0812000000' + i, TanggalBooking: '2026-01-15',
      TargetSerahTerima: '2026-11-30', Status: UNIT_STATUS.PROSES
    });
  });

  return 'Demo data seeded.';
}
