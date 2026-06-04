/**
 * Setting.gs - Company setting getters/setters and the interactive Site Plan
 * data feed (unit colour coding).
 */

/** getSetting(token) - company profile row. */
function getSetting(token) {
  try {
    requireSession_(token);
    return ok_(companySetting_());
  } catch (e) {
    return err_(e.message);
  }
}

/** saveSetting(token, payload) - OWNER only. */
function saveSetting(token, payload) {
  try {
    var s = requireRole_(token, [ROLES.OWNER]);
    var existing = readAll_(SHEETS.SETTING)[0];
    var fields = {
      NamaPerusahaan: payload.NamaPerusahaan,
      Alamat: payload.Alamat,
      Logo: payload.Logo || '',
      NoWA: payload.NoWA || '',
      Email: payload.Email || ''
    };
    if (existing) {
      update_(SHEETS.SETTING, existing._row, fields);
    } else {
      fields.ID = 'SET001';
      insert_(SHEETS.SETTING, fields);
    }
    writeLog(s.email, 'Update setting perusahaan');
    return ok_(fields);
  } catch (e) {
    return err_(e.message);
  }
}

/**
 * getSitePlan(token, projectId) - units with a colour status for the
 * interactive site plan: hijau (selesai), kuning (proses), merah (terlambat).
 */
function getSitePlan(token, projectId) {
  try {
    requireSession_(token);
    var todayStr = today_();
    var units = readAll_(SHEETS.UNIT).filter(function (u) {
      return !projectId || String(u.ProjectID) === String(projectId);
    }).map(function (u) {
      var pct = calcUnitProgress_(u.UnitID);
      var color = 'kuning';
      var terlambat = u.TargetSerahTerima && String(u.TargetSerahTerima) < todayStr &&
        u.Status !== UNIT_STATUS.SELESAI && u.Status !== UNIT_STATUS.DISERAHTERIMAKAN;
      if (u.Status === UNIT_STATUS.SELESAI || u.Status === UNIT_STATUS.DISERAHTERIMAKAN) {
        color = 'hijau';
      } else if (terlambat) {
        color = 'merah';
      }
      return {
        UnitID: u.UnitID, Blok: u.Blok, Nomor: u.Nomor, Type: u.Type,
        Status: u.Status, Progress: pct, color: color
      };
    });
    return ok_(units);
  } catch (e) {
    return err_(e.message);
  }
}
