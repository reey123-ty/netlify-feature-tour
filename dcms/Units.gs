/**
 * Units.gs - Unit CRUD, search/filter, and the rich unit detail view.
 */

/** getUnits(token, filter) - list units with optional filter + progress. */
function getUnits(token, filter) {
  try {
    requireSession_(token);
    filter = filter || {};
    var units = readAll_(SHEETS.UNIT).filter(function (u) {
      if (filter.projectId && String(u.ProjectID) !== String(filter.projectId)) return false;
      if (filter.blok && String(u.Blok) !== String(filter.blok)) return false;
      if (filter.status && String(u.Status) !== String(filter.status)) return false;
      if (filter.q) {
        var q = String(filter.q).toLowerCase();
        var hay = [u.UnitID, u.Blok, u.Nomor, u.Type, u.NamaKonsumen].join(' ').toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
    units.forEach(function (u) { u.Progress = calcUnitProgress_(u.UnitID); });
    return ok_(units);
  } catch (e) {
    return err_(e.message);
  }
}

/** saveUnit(token, payload) - create/update unit (OWNER, MANAGER, PENGAWAS). */
function saveUnit(token, payload) {
  try {
    var s = requireRole_(token, [ROLES.OWNER, ROLES.MANAGER, ROLES.PENGAWAS]);
    var fields = {
      ProjectID: payload.ProjectID,
      Blok: payload.Blok,
      Nomor: payload.Nomor,
      Type: payload.Type,
      LuasTanah: payload.LuasTanah,
      LuasBangunan: payload.LuasBangunan,
      NamaKonsumen: payload.NamaKonsumen,
      NoHPKonsumen: payload.NoHPKonsumen,
      TanggalBooking: payload.TanggalBooking,
      TargetSerahTerima: payload.TargetSerahTerima,
      Status: payload.Status || UNIT_STATUS.BELUM_MULAI
    };
    if (payload.UnitID) {
      var existing = findById_(SHEETS.UNIT, 'UnitID', payload.UnitID);
      if (!existing) return err_('Unit tidak ditemukan.');
      update_(SHEETS.UNIT, existing._row, fields);
      writeLog(s.email, 'Edit unit ' + payload.UnitID);
      return ok_(Object.assign({ UnitID: payload.UnitID }, fields));
    }
    fields.UnitID = nextId_(SHEETS.UNIT, 'UnitID', 'UNT');
    insert_(SHEETS.UNIT, fields);
    writeLog(s.email, 'Tambah unit ' + fields.UnitID);
    return ok_(fields);
  } catch (e) {
    return err_(e.message);
  }
}

/**
 * getUnitDetail(token, unitId) - full unit dossier:
 * data unit + konsumen, progress timeline, foto galeri, riwayat QC,
 * riwayat komplain, dan info garansi.
 */
function getUnitDetail(token, unitId) {
  try {
    requireSession_(token);
    var unit = findById_(SHEETS.UNIT, 'UnitID', unitId);
    if (!unit) return err_('Unit tidak ditemukan.');

    var project = findById_(SHEETS.PROJECT, 'ProjectID', unit.ProjectID);
    var tahapMap = masterTahapMap_();

    var progress = findWhere_(SHEETS.PROGRESS, function (p) {
      return String(p.UnitID) === String(unitId);
    }).sort(byDateAsc_('Tanggal'));

    var photos = readAll_(SHEETS.FOTO_PROGRESS);
    var timeline = progress.map(function (p) {
      var tahap = tahapMap[p.TahapID] || {};
      return {
        ProgressID: p.ProgressID,
        Tanggal: p.Tanggal,
        Tahap: tahap.NamaTahap || p.TahapID,
        Bobot: tahap.Bobot || 0,
        ProgressPersen: p.ProgressPersen,
        Keterangan: p.Keterangan,
        UserInput: p.UserInput,
        Foto: photos.filter(function (f) { return String(f.ProgressID) === String(p.ProgressID); })
      };
    });

    var galeri = [];
    timeline.forEach(function (t) {
      t.Foto.forEach(function (f) { galeri.push(f); });
    });

    var qc = findWhere_(SHEETS.QC, function (q) { return String(q.UnitID) === String(unitId); });
    var komplain = findWhere_(SHEETS.KOMPLAIN, function (k) { return String(k.UnitID) === String(unitId); });
    var garansi = findById_(SHEETS.GARANSI, 'UnitID', unitId);
    if (garansi) garansi.SisaHari = sisaHariGaransi_(garansi.TanggalBerakhir);

    return ok_({
      unit: unit,
      project: project,
      progress: calcUnitProgress_(unitId),
      timeline: timeline,
      galeri: galeri,
      qc: qc,
      komplain: komplain,
      garansi: garansi
    });
  } catch (e) {
    return err_(e.message);
  }
}

/** Sort comparator by an ascending date field. */
function byDateAsc_(field) {
  return function (a, b) { return String(a[field]).localeCompare(String(b[field])); };
}

/** Computes remaining warranty days from an end date string. */
function sisaHariGaransi_(tanggalBerakhir) {
  if (!tanggalBerakhir) return null;
  var end = new Date(tanggalBerakhir);
  if (isNaN(end.getTime())) return null;
  var diff = Math.ceil((end.getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24));
  return diff;
}
