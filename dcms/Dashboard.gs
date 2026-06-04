/**
 * Dashboard.gs - Aggregated KPIs and chart series for the dashboard.
 */

/**
 * getDashboard(token) -> widgets + charts.
 * Widgets: total project, total unit, unit dalam pembangunan, unit selesai,
 * komplain aktif, progress keseluruhan, target mingguan, unit terlambat.
 */
function getDashboard(token) {
  try {
    requireSession_(token);
    var projects = readAll_(SHEETS.PROJECT);
    var units = readAll_(SHEETS.UNIT);
    var komplain = readAll_(SHEETS.KOMPLAIN);
    var targets = readAll_(SHEETS.TARGET_MINGGUAN);

    var unitProgress = {};
    units.forEach(function (u) { unitProgress[u.UnitID] = calcUnitProgress_(u.UnitID); });

    var dalamPembangunan = units.filter(function (u) { return u.Status === UNIT_STATUS.PROSES; }).length;
    var selesai = units.filter(function (u) {
      return u.Status === UNIT_STATUS.SELESAI || u.Status === UNIT_STATUS.DISERAHTERIMAKAN;
    }).length;
    var komplainAktif = komplain.filter(function (k) {
      return ['OPEN', 'IN PROGRESS', 'PENDING'].indexOf(k.Status) !== -1;
    }).length;

    var avgProgress = units.length
      ? Math.round(units.reduce(function (s, u) { return s + unitProgress[u.UnitID]; }, 0) / units.length)
      : 0;

    // Unit terlambat: target serah terima sudah lewat tapi belum selesai.
    var todayStr = today_();
    var terlambat = units.filter(function (u) {
      if (u.Status === UNIT_STATUS.SELESAI || u.Status === UNIT_STATUS.DISERAHTERIMAKAN) return false;
      return u.TargetSerahTerima && String(u.TargetSerahTerima) < todayStr;
    }).length;

    var targetMingguanAktif = targets.filter(function (t) {
      return String(t.Status).toUpperCase() !== 'SELESAI';
    }).length;

    return ok_({
      widgets: {
        totalProject: projects.length,
        totalUnit: units.length,
        unitDalamPembangunan: dalamPembangunan,
        unitSelesai: selesai,
        komplainAktif: komplainAktif,
        progressKeseluruhan: avgProgress,
        targetMingguan: targetMingguanAktif,
        unitTerlambat: terlambat
      },
      charts: {
        progressBulanan: monthlySeries_(SHEETS.PROGRESS, 'Tanggal'),
        komplainBulanan: monthlySeries_(SHEETS.KOMPLAIN, 'Tanggal'),
        progressPerProject: projects.map(function (p) {
          var pu = units.filter(function (u) { return String(u.ProjectID) === String(p.ProjectID); });
          var avg = pu.length ? Math.round(pu.reduce(function (s, u) {
            return s + unitProgress[u.UnitID];
          }, 0) / pu.length) : 0;
          return { label: p.NamaProyek, value: avg };
        })
      }
    });
  } catch (e) {
    return err_(e.message);
  }
}

/** Counts rows per YYYY-MM for a date field, last 6 months. */
function monthlySeries_(sheetName, dateField) {
  var counts = {};
  readAll_(sheetName).forEach(function (r) {
    var d = String(r[dateField] || '');
    var ym = d.length >= 7 ? d.substring(0, 7) : null;
    if (ym) counts[ym] = (counts[ym] || 0) + 1;
  });
  var months = [];
  var now = new Date();
  for (var i = 5; i >= 0; i--) {
    var dt = new Date(now.getFullYear(), now.getMonth() - i, 1);
    var ym = Utilities.formatDate(dt, TZ, 'yyyy-MM');
    months.push({ label: ym, value: counts[ym] || 0 });
  }
  return months;
}
