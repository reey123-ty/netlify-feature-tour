/**
 * Notification.gs - AUTO EMAIL NOTIFICATION on key events.
 * Uses MailApp; fails soft so a mail error never blocks a data write.
 */

/** Returns the company email + WA from SETTING. */
function companySetting_() {
  return readAll_(SHEETS.SETTING)[0] || {};
}

/** Sends mail, swallowing errors (logged only). */
function sendEmailNotification(to, subject, body) {
  try {
    if (!to) return;
    MailApp.sendEmail({ to: to, subject: '[DCMS] ' + subject, htmlBody: body });
  } catch (e) {
    writeLog('system', 'Email gagal: ' + e.message);
  }
}

/** Recipients who manage operations (OWNER, MANAGER). */
function managementEmails_() {
  return findWhere_(SHEETS.USER, function (u) {
    return (u.Role === ROLES.OWNER || u.Role === ROLES.MANAGER) &&
      String(u.Status).toUpperCase() === 'AKTIF' && u.Email;
  }).map(function (u) { return u.Email; });
}

/** Notifies management when new progress is recorded. */
function notifyProgress_(unit, tahap, persen) {
  var to = managementEmails_().join(',');
  var label = (unit.Blok || '') + unit.Nomor;
  sendEmailNotification(to, 'Progress baru unit ' + label,
    '<p>Progress baru pada unit <b>' + label + '</b> (' + unit.UnitID + ').</p>' +
    '<p>Tahap: <b>' + tahap.NamaTahap + '</b> — ' + persen + '%</p>' +
    '<p>Total progress unit: <b>' + calcUnitProgress_(unit.UnitID) + '%</b></p>');
}

/** Notifies CS/management when a complaint is created. */
function notifyComplaintNew_(ticketId, unit, payload) {
  var cs = findWhere_(SHEETS.USER, function (u) {
    return u.Role === ROLES.CS && String(u.Status).toUpperCase() === 'AKTIF' && u.Email;
  }).map(function (u) { return u.Email; });
  var to = cs.concat(managementEmails_()).join(',');
  sendEmailNotification(to, 'Komplain baru ' + ticketId,
    '<p>Komplain baru untuk unit <b>' + unit.UnitID + '</b>.</p>' +
    '<p>Kategori: ' + (payload.Kategori || '-') + '</p>' +
    '<p>Deskripsi: ' + (payload.Deskripsi || '-') + '</p>');
}

/** Notifies the consumer (if their email exists) when a complaint is resolved. */
function notifyComplaintDone_(ticket, status) {
  var consumer = findWhere_(SHEETS.USER, function (u) {
    return u.Role === ROLES.KONSUMEN && String(u.Nama).toLowerCase() === String(ticket.NamaKonsumen).toLowerCase();
  })[0];
  var to = consumer ? consumer.Email : '';
  if (!to) return;
  sendEmailNotification(to, 'Komplain ' + ticket.TicketID + ' ' + status,
    '<p>Komplain Anda (<b>' + ticket.TicketID + '</b>) berstatus <b>' + status + '</b>.</p>' +
    '<p>Terima kasih.</p>');
}
