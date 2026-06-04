/**
 * QC.gs - Quality Control checklist per unit (LULUS / REVISI).
 */

/** Default QC checklist items shown in the form. */
var QC_ITEMS = ['Pondasi', 'Sloof', 'Kolom', 'Dinding', 'Atap', 'Keramik', 'Cat', 'Listrik', 'Air'];

/** getQC(token, unitId) - QC records for a unit (+ the checklist template). */
function getQC(token, unitId) {
  try {
    requireSession_(token);
    var rows = unitId
      ? findWhere_(SHEETS.QC, function (q) { return String(q.UnitID) === String(unitId); })
      : readAll_(SHEETS.QC);
    return ok_({ items: QC_ITEMS, records: rows });
  } catch (e) {
    return err_(e.message);
  }
}

/**
 * saveQC(token, payload) - upsert a QC checklist item result.
 * payload: {QCID?, UnitID, ItemQC, Status (LULUS|REVISI), Catatan}
 */
function saveQC(token, payload) {
  try {
    var s = requireRole_(token, [ROLES.PENGAWAS, ROLES.MANAGER, ROLES.OWNER]);
    if (QC_STATUS.indexOf(payload.Status) === -1) return err_('Status QC tidak valid.');
    var fields = {
      UnitID: payload.UnitID,
      ItemQC: payload.ItemQC,
      Status: payload.Status,
      Catatan: payload.Catatan || '',
      Tanggal: payload.Tanggal || today_()
    };
    if (payload.QCID) {
      var existing = findById_(SHEETS.QC, 'QCID', payload.QCID);
      if (!existing) return err_('Item QC tidak ditemukan.');
      update_(SHEETS.QC, existing._row, fields);
    } else {
      fields.QCID = nextId_(SHEETS.QC, 'QCID', 'QC', 6);
      insert_(SHEETS.QC, fields);
    }
    writeLog(s.email, 'QC ' + payload.UnitID + ' / ' + payload.ItemQC + ' = ' + payload.Status);
    return ok_(fields);
  } catch (e) {
    return err_(e.message);
  }
}
