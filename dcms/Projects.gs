/**
 * Projects.gs - Project CRUD. Restricted to OWNER and MANAGER for writes;
 * all authenticated roles may read.
 */

/** getProjects(token) -> list of projects with derived progress + counts. */
function getProjects(token) {
  try {
    requireSession_(token);
    var units = readAll_(SHEETS.UNIT);
    var projects = readAll_(SHEETS.PROJECT).map(function (p) {
      var projUnits = units.filter(function (u) { return String(u.ProjectID) === String(p.ProjectID); });
      var avg = projUnits.length
        ? projUnits.reduce(function (s, u) { return s + calcUnitProgress_(u.UnitID); }, 0) / projUnits.length
        : 0;
      p.JumlahUnitAktual = projUnits.length;
      p.ProgressKeseluruhan = Math.round(avg);
      return p;
    });
    return ok_(projects);
  } catch (e) {
    return err_(e.message);
  }
}

/** saveProject(token, payload) - creates or updates by ProjectID. */
function saveProject(token, payload) {
  try {
    var s = requireRole_(token, [ROLES.OWNER, ROLES.MANAGER]);
    var fields = {
      NamaProyek: payload.NamaProyek,
      Lokasi: payload.Lokasi,
      TanggalMulai: payload.TanggalMulai,
      TargetSelesai: payload.TargetSelesai,
      JumlahUnit: payload.JumlahUnit,
      Status: payload.Status || 'Aktif'
    };
    if (payload.ProjectID) {
      var existing = findById_(SHEETS.PROJECT, 'ProjectID', payload.ProjectID);
      if (!existing) return err_('Proyek tidak ditemukan.');
      update_(SHEETS.PROJECT, existing._row, fields);
      writeLog(s.email, 'Edit proyek ' + payload.ProjectID);
      return ok_(Object.assign({ ProjectID: payload.ProjectID }, fields));
    }
    fields.ProjectID = nextId_(SHEETS.PROJECT, 'ProjectID', 'PRJ');
    insert_(SHEETS.PROJECT, fields);
    writeLog(s.email, 'Tambah proyek ' + fields.ProjectID);
    return ok_(fields);
  } catch (e) {
    return err_(e.message);
  }
}

/** deleteProject(token, projectId) - OWNER only. Blocks if units exist. */
function deleteProject(token, projectId) {
  try {
    var s = requireRole_(token, [ROLES.OWNER]);
    var units = findWhere_(SHEETS.UNIT, function (u) { return String(u.ProjectID) === String(projectId); });
    if (units.length) return err_('Tidak bisa hapus: masih ada ' + units.length + ' unit.');
    var existing = findById_(SHEETS.PROJECT, 'ProjectID', projectId);
    if (!existing) return err_('Proyek tidak ditemukan.');
    remove_(SHEETS.PROJECT, existing._row);
    writeLog(s.email, 'Hapus proyek ' + projectId);
    return ok_(true);
  } catch (e) {
    return err_(e.message);
  }
}
