/**
 * Complaint.gs - Consumer complaint tickets, photo evidence (before/after),
 * responses and closing. Konsumen create; CS/MANAGER handle.
 */

/** getComplaint(token, filter) - tickets with photos + responses joined. */
function getComplaint(token, filter) {
  try {
    var s = requireSession_(token);
    filter = filter || {};
    var fotos = readAll_(SHEETS.KOMPLAIN_FOTO);
    var respons = readAll_(SHEETS.KOMPLAIN_RESPON);
    var rows = readAll_(SHEETS.KOMPLAIN).filter(function (k) {
      if (filter.unitId && String(k.UnitID) !== String(filter.unitId)) return false;
      if (filter.status && String(k.Status) !== String(filter.status)) return false;
      // Konsumen only see tickets for their own unit(s).
      if (s.role === ROLES.KONSUMEN && filter.unitId) {
        return String(k.UnitID) === String(filter.unitId);
      }
      return true;
    });
    rows.forEach(function (k) {
      k.Foto = fotos.filter(function (f) { return String(f.TicketID) === String(k.TicketID); });
      k.Respon = respons.filter(function (r) { return String(r.TicketID) === String(k.TicketID); })
        .sort(byDateAsc_('Tanggal'));
    });
    return ok_(rows);
  } catch (e) {
    return err_(e.message);
  }
}

/**
 * saveComplaint(token, payload) - create a new ticket.
 * payload: {UnitID, NamaKonsumen, Kategori, Deskripsi, photos[]}
 */
function saveComplaint(token, payload) {
  try {
    var s = requireSession_(token);
    var unit = findById_(SHEETS.UNIT, 'UnitID', payload.UnitID);
    if (!unit) return err_('Unit tidak ditemukan.');

    var ticketId = nextId_(SHEETS.KOMPLAIN, 'TicketID', 'CMP', 6);
    insert_(SHEETS.KOMPLAIN, {
      TicketID: ticketId,
      UnitID: payload.UnitID,
      Tanggal: today_(),
      NamaKonsumen: payload.NamaKonsumen || s.nama,
      Kategori: payload.Kategori || 'Umum',
      Deskripsi: payload.Deskripsi || '',
      Status: 'OPEN'
    });

    var folder = getComplaintFolder_(ticketId);
    (payload.photos || []).forEach(function (ph, i) {
      var saved = saveImageToDrive_(folder, ph.dataUrl, ticketId + '_before_' + (i + 1) + '.jpg', []);
      insert_(SHEETS.KOMPLAIN_FOTO, {
        FotoID: nextId_(SHEETS.KOMPLAIN_FOTO, 'FotoID', 'KIMG', 6),
        TicketID: ticketId,
        Jenis: 'BEFORE',
        DriveURL: saved.url,
        Tanggal: today_()
      });
    });

    writeLog(s.email, 'Komplain baru ' + ticketId + ' unit ' + payload.UnitID);
    notifyComplaintNew_(ticketId, unit, payload);
    return ok_({ TicketID: ticketId });
  } catch (e) {
    return err_(e.message);
  }
}

/**
 * replyComplaint(token, payload) - add a response and optionally move status.
 * payload: {TicketID, Respon, Status?, afterPhotos[]}
 */
function replyComplaint(token, payload) {
  try {
    var s = requireRole_(token, [ROLES.CS, ROLES.MANAGER, ROLES.OWNER]);
    var ticket = findById_(SHEETS.KOMPLAIN, 'TicketID', payload.TicketID);
    if (!ticket) return err_('Tiket tidak ditemukan.');

    insert_(SHEETS.KOMPLAIN_RESPON, {
      ResponID: nextId_(SHEETS.KOMPLAIN_RESPON, 'ResponID', 'RSP', 6),
      TicketID: payload.TicketID,
      Tanggal: timestamp_(),
      Petugas: s.nama + ' (' + s.role + ')',
      Respon: payload.Respon || ''
    });

    if (payload.Status && KOMPLAIN_STATUS.indexOf(payload.Status) !== -1) {
      update_(SHEETS.KOMPLAIN, ticket._row, { Status: payload.Status });
    } else if (ticket.Status === 'OPEN') {
      update_(SHEETS.KOMPLAIN, ticket._row, { Status: 'IN PROGRESS' });
    }

    var folder = getComplaintFolder_(payload.TicketID);
    (payload.afterPhotos || []).forEach(function (ph, i) {
      var saved = saveImageToDrive_(folder, ph.dataUrl, payload.TicketID + '_after_' + (i + 1) + '.jpg', []);
      insert_(SHEETS.KOMPLAIN_FOTO, {
        FotoID: nextId_(SHEETS.KOMPLAIN_FOTO, 'FotoID', 'KIMG', 6),
        TicketID: payload.TicketID,
        Jenis: 'AFTER',
        DriveURL: saved.url,
        Tanggal: today_()
      });
    });

    writeLog(s.email, 'Respon komplain ' + payload.TicketID);
    return ok_(true);
  } catch (e) {
    return err_(e.message);
  }
}

/** closeComplaint(token, ticketId) - mark a ticket DONE then CLOSED. */
function closeComplaint(token, ticketId) {
  try {
    var s = requireRole_(token, [ROLES.CS, ROLES.MANAGER, ROLES.OWNER]);
    var ticket = findById_(SHEETS.KOMPLAIN, 'TicketID', ticketId);
    if (!ticket) return err_('Tiket tidak ditemukan.');
    var next = ticket.Status === 'DONE' ? 'CLOSED' : 'DONE';
    update_(SHEETS.KOMPLAIN, ticket._row, { Status: next });
    writeLog(s.email, 'Komplain ' + ticketId + ' -> ' + next);
    if (next === 'CLOSED' || next === 'DONE') notifyComplaintDone_(ticket, next);
    return ok_({ Status: next });
  } catch (e) {
    return err_(e.message);
  }
}
