/**
 * Report.gs - Report generation (PDF/HTML) for weekly/monthly/yearly periods,
 * plus warranty (GARANSI) and weekly target (TARGET_MINGGUAN) helpers.
 */

/**
 * generateReport(token, payload) - builds an HTML report and saves a PDF to
 * the "Laporan" Drive folder.
 * payload: {jenis: 'mingguan'|'bulanan'|'tahunan', projectId?, periode?}
 * Returns {url, html}.
 */
function generateReport(token, payload) {
  try {
    requireRole_(token, [ROLES.OWNER, ROLES.MANAGER, ROLES.PENGAWAS]);
    payload = payload || {};
    var jenis = payload.jenis || 'mingguan';
    var range = reportRange_(jenis, payload.periode);

    var units = readAll_(SHEETS.UNIT).filter(function (u) {
      return !payload.projectId || String(u.ProjectID) === String(payload.projectId);
    });
    var progress = readAll_(SHEETS.PROGRESS).filter(function (p) {
      return inRange_(p.Tanggal, range) &&
        (!payload.projectId || String(p.ProjectID) === String(payload.projectId));
    });
    var komplain = readAll_(SHEETS.KOMPLAIN).filter(function (k) {
      return inRange_(k.Tanggal, range);
    });

    var company = companySetting_();
    var html = buildReportHtml_(company, jenis, range, units, progress, komplain);

    // Render to PDF and store in Drive.
    var blob = Utilities.newBlob(html, 'text/html', 'report.html')
      .getAs('application/pdf')
      .setName('Laporan_' + jenis + '_' + range.from + '_' + range.to + '.pdf');
    var folder = getOrCreateFolder_(getDriveRoot_(), 'Laporan');
    var file = folder.createFile(blob);
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

    writeLog(getSession_(token).email, 'Generate laporan ' + jenis);
    return ok_({ url: 'https://drive.google.com/uc?export=download&id=' + file.getId(), html: html });
  } catch (e) {
    return err_(e.message);
  }
}

/** Computes a {from,to} date range string pair for the report type. */
function reportRange_(jenis, periode) {
  var base = periode ? new Date(periode) : new Date();
  if (isNaN(base.getTime())) base = new Date();
  var from, to;
  if (jenis === 'tahunan') {
    from = new Date(base.getFullYear(), 0, 1);
    to = new Date(base.getFullYear(), 11, 31);
  } else if (jenis === 'bulanan') {
    from = new Date(base.getFullYear(), base.getMonth(), 1);
    to = new Date(base.getFullYear(), base.getMonth() + 1, 0);
  } else { // mingguan
    var day = base.getDay();
    var diffToMon = (day + 6) % 7;
    from = new Date(base); from.setDate(base.getDate() - diffToMon);
    to = new Date(from); to.setDate(from.getDate() + 6);
  }
  return {
    from: Utilities.formatDate(from, TZ, 'yyyy-MM-dd'),
    to: Utilities.formatDate(to, TZ, 'yyyy-MM-dd')
  };
}

/** True if a date string falls within an inclusive range. */
function inRange_(dateStr, range) {
  var d = String(dateStr || '');
  return d >= range.from && d <= range.to;
}

/** Builds the printable HTML body for a report. */
function buildReportHtml_(company, jenis, range, units, progress, komplain) {
  var rows = progress.map(function (p) {
    return '<tr><td>' + p.Tanggal + '</td><td>' + p.UnitID + '</td><td>' +
      p.TahapID + '</td><td>' + p.ProgressPersen + '%</td><td>' +
      (p.Keterangan || '') + '</td><td>' + (p.UserInput || '') + '</td></tr>';
  }).join('');

  return '<html><head><meta charset="utf-8"><style>' +
    'body{font-family:Arial,sans-serif;font-size:12px;color:#222}' +
    'h1{font-size:18px;margin:0}h2{font-size:14px;border-bottom:2px solid #444;padding-bottom:4px}' +
    'table{width:100%;border-collapse:collapse;margin-top:8px}' +
    'th,td{border:1px solid #ccc;padding:4px 6px;text-align:left}th{background:#f0f0f0}' +
    '.meta{color:#666;margin:4px 0 16px}</style></head><body>' +
    '<h1>' + (company.NamaPerusahaan || 'Developer Monitoring') + '</h1>' +
    '<div class="meta">' + (company.Alamat || '') + '</div>' +
    '<h2>Laporan ' + jenis.toUpperCase() + ' (' + range.from + ' s/d ' + range.to + ')</h2>' +
    '<p>Total unit: <b>' + units.length + '</b> &middot; Entri progress: <b>' + progress.length +
    '</b> &middot; Komplain periode ini: <b>' + komplain.length + '</b></p>' +
    '<table><thead><tr><th>Tanggal</th><th>Unit</th><th>Tahap</th><th>%</th>' +
    '<th>Keterangan</th><th>Input Oleh</th></tr></thead><tbody>' +
    (rows || '<tr><td colspan="6">Tidak ada data progress pada periode ini.</td></tr>') +
    '</tbody></table>' +
    '<p style="margin-top:24px;color:#888">Dibuat otomatis oleh DCMS pada ' + timestamp_() + '</p>' +
    '</body></html>';
}

// ---------------------------------------------------------------------------
// GARANSI (warranty)
// ---------------------------------------------------------------------------

/** getGaransi(token, unitId) - warranty record with remaining days. */
function getGaransi(token, unitId) {
  try {
    requireSession_(token);
    var g = findById_(SHEETS.GARANSI, 'UnitID', unitId);
    if (g) g.SisaHari = sisaHariGaransi_(g.TanggalBerakhir);
    return ok_(g);
  } catch (e) {
    return err_(e.message);
  }
}

/** saveGaransi(token, payload) - set/extend a unit's warranty window. */
function saveGaransi(token, payload) {
  try {
    var s = requireRole_(token, [ROLES.OWNER, ROLES.MANAGER]);
    var fields = {
      UnitID: payload.UnitID,
      TanggalMulai: payload.TanggalMulai,
      TanggalBerakhir: payload.TanggalBerakhir,
      Status: payload.Status || 'AKTIF'
    };
    var existing = findById_(SHEETS.GARANSI, 'UnitID', payload.UnitID);
    if (existing) {
      update_(SHEETS.GARANSI, existing._row, fields);
    } else {
      fields.GaransiID = nextId_(SHEETS.GARANSI, 'GaransiID', 'GRS', 6);
      insert_(SHEETS.GARANSI, fields);
    }
    writeLog(s.email, 'Set garansi unit ' + payload.UnitID);
    return ok_(fields);
  } catch (e) {
    return err_(e.message);
  }
}

// ---------------------------------------------------------------------------
// TARGET MINGGUAN (weekly targets)
// ---------------------------------------------------------------------------

/** getTargetMingguan(token, unitId) - weekly targets for a unit. */
function getTargetMingguan(token, unitId) {
  try {
    requireSession_(token);
    var rows = unitId
      ? findWhere_(SHEETS.TARGET_MINGGUAN, function (t) { return String(t.UnitID) === String(unitId); })
      : readAll_(SHEETS.TARGET_MINGGUAN);
    return ok_(rows);
  } catch (e) {
    return err_(e.message);
  }
}

/** saveTargetMingguan(token, payload) - create/update a weekly target. */
function saveTargetMingguan(token, payload) {
  try {
    var s = requireRole_(token, [ROLES.OWNER, ROLES.MANAGER, ROLES.PENGAWAS]);
    var fields = {
      UnitID: payload.UnitID,
      MingguKe: payload.MingguKe,
      TargetPekerjaan: payload.TargetPekerjaan,
      TargetPersen: payload.TargetPersen,
      RealisasiPersen: payload.RealisasiPersen || 0,
      Status: payload.Status || 'BERJALAN'
    };
    if (payload.TargetID) {
      var existing = findById_(SHEETS.TARGET_MINGGUAN, 'TargetID', payload.TargetID);
      if (!existing) return err_('Target tidak ditemukan.');
      update_(SHEETS.TARGET_MINGGUAN, existing._row, fields);
    } else {
      fields.TargetID = nextId_(SHEETS.TARGET_MINGGUAN, 'TargetID', 'TGT', 6);
      insert_(SHEETS.TARGET_MINGGUAN, fields);
    }
    writeLog(s.email, 'Set target mingguan unit ' + payload.UnitID);
    return ok_(fields);
  } catch (e) {
    return err_(e.message);
  }
}
