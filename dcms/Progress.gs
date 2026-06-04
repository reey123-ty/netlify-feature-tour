/**
 * Progress.gs - Progress input, auto weighted calculation, and photo uploads
 * with GPS + watermark metadata.
 *
 * AUTO PROGRESS CALCULATION: the overall percentage of a unit is derived from
 * the weighted (bobot) stages in MASTER_TAHAP — supervisors never type the
 * overall percentage manually. Each progress entry records how complete a
 * single stage is (0-100); the unit total is the weighted sum.
 */

/** Returns MASTER_TAHAP keyed by TahapID. */
function masterTahapMap_() {
  var map = {};
  readAll_(SHEETS.MASTER_TAHAP).forEach(function (t) { map[t.TahapID] = t; });
  return map;
}

/** Total weight of all stages (should be 100). */
function totalBobot_() {
  return readAll_(SHEETS.MASTER_TAHAP).reduce(function (s, t) {
    return s + (Number(t.Bobot) || 0);
  }, 0);
}

/**
 * calcUnitProgress_(unitId) -> 0..100 weighted progress.
 * Uses the latest record per stage as that stage's completion.
 */
function calcUnitProgress_(unitId) {
  var tahapMap = masterTahapMap_();
  var records = findWhere_(SHEETS.PROGRESS, function (p) {
    return String(p.UnitID) === String(unitId);
  }).sort(byDateAsc_('Tanggal'));

  var latestPerTahap = {};
  records.forEach(function (p) { latestPerTahap[p.TahapID] = Number(p.ProgressPersen) || 0; });

  var total = 0;
  Object.keys(latestPerTahap).forEach(function (tahapId) {
    var bobot = tahapMap[tahapId] ? Number(tahapMap[tahapId].Bobot) : 0;
    total += bobot * latestPerTahap[tahapId] / 100;
  });
  var denom = totalBobot_() || 100;
  return Math.round(Math.min(100, total / denom * 100));
}

/**
 * saveProgress(token, payload) - records a progress entry for a unit stage.
 * payload: {ProjectID, UnitID, TahapID, StagePercent (0-100), Keterangan, photos[]}
 * photos: [{dataUrl, lat, lng}]
 */
function saveProgress(token, payload) {
  try {
    var s = requireRole_(token, [ROLES.PENGAWAS, ROLES.MANAGER, ROLES.OWNER]);
    var unit = findById_(SHEETS.UNIT, 'UnitID', payload.UnitID);
    if (!unit) return err_('Unit tidak ditemukan.');
    var tahap = findById_(SHEETS.MASTER_TAHAP, 'TahapID', payload.TahapID);
    if (!tahap) return err_('Tahap tidak valid.');

    var stagePercent = Math.max(0, Math.min(100, Number(payload.StagePercent || 100)));
    var progressId = nextId_(SHEETS.PROGRESS, 'ProgressID', 'PRG', 6);

    insert_(SHEETS.PROGRESS, {
      ProgressID: progressId,
      Tanggal: payload.Tanggal || today_(),
      ProjectID: unit.ProjectID,
      UnitID: unit.UnitID,
      TahapID: payload.TahapID,
      ProgressPersen: stagePercent,
      Keterangan: payload.Keterangan || '',
      UserInput: s.email,
      Timestamp: timestamp_()
    });

    // Upload photos with GPS + watermark.
    var project = findById_(SHEETS.PROJECT, 'ProjectID', unit.ProjectID);
    var unitLabel = (unit.Blok || '') + unit.Nomor;
    var folder = getProgressFolder_(project ? project.NamaProyek : 'Project', unitLabel);
    (payload.photos || []).forEach(function (ph, i) {
      var saved = saveImageToDrive_(folder, ph.dataUrl,
        progressId + '_' + (i + 1) + '.jpg',
        [project ? project.NamaProyek : '', unitLabel, today_(), now_()]);
      insert_(SHEETS.FOTO_PROGRESS, {
        FotoID: nextId_(SHEETS.FOTO_PROGRESS, 'FotoID', 'IMG', 6),
        ProgressID: progressId,
        DriveFileID: saved.fileId,
        DriveURL: saved.url,
        Latitude: ph.lat || '',
        Longitude: ph.lng || '',
        Tanggal: today_(),
        Jam: now_()
      });
    });

    // Auto-update unit status from computed progress.
    var pct = calcUnitProgress_(unit.UnitID);
    var newStatus = pct >= 100 ? UNIT_STATUS.SELESAI : (pct > 0 ? UNIT_STATUS.PROSES : UNIT_STATUS.BELUM_MULAI);
    if (newStatus !== unit.Status && unit.Status !== UNIT_STATUS.DISERAHTERIMAKAN) {
      update_(SHEETS.UNIT, unit._row, { Status: newStatus });
    }

    writeLog(s.email, 'Input progress ' + unit.UnitID + ' tahap ' + tahap.NamaTahap + ' (' + stagePercent + '%)');
    notifyProgress_(unit, tahap, stagePercent);
    return ok_({ ProgressID: progressId, UnitProgress: pct });
  } catch (e) {
    return err_(e.message);
  }
}

/** getProgress(token, filter) - progress entries with stage + photos joined. */
function getProgress(token, filter) {
  try {
    requireSession_(token);
    filter = filter || {};
    var tahapMap = masterTahapMap_();
    var photos = readAll_(SHEETS.FOTO_PROGRESS);
    var rows = readAll_(SHEETS.PROGRESS).filter(function (p) {
      if (filter.projectId && String(p.ProjectID) !== String(filter.projectId)) return false;
      if (filter.unitId && String(p.UnitID) !== String(filter.unitId)) return false;
      if (filter.tahapId && String(p.TahapID) !== String(filter.tahapId)) return false;
      if (filter.tanggal && String(p.Tanggal) !== String(filter.tanggal)) return false;
      return true;
    }).sort(byDateAsc_('Tanggal'));

    rows.forEach(function (p) {
      var t = tahapMap[p.TahapID] || {};
      p.NamaTahap = t.NamaTahap || p.TahapID;
      p.Foto = photos.filter(function (f) { return String(f.ProgressID) === String(p.ProgressID); });
    });
    return ok_(rows);
  } catch (e) {
    return err_(e.message);
  }
}

/** getMasterTahap(token) - the weighted stage list for forms. */
function getMasterTahap(token) {
  try {
    requireSession_(token);
    return ok_(readAll_(SHEETS.MASTER_TAHAP));
  } catch (e) {
    return err_(e.message);
  }
}
