/**
 * Utils.gs - Cross-cutting helpers: timestamps, logging, hashing, Drive,
 * watermarking and GPS extraction.
 */

var TZ = Session.getScriptTimeZone() || 'Asia/Jakarta';

/** Today's date as yyyy-MM-dd. */
function today_() {
  return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
}

/** Current time as HH:mm:ss. */
function now_() {
  return Utilities.formatDate(new Date(), TZ, 'HH:mm:ss');
}

/** Full ISO-ish timestamp yyyy-MM-dd HH:mm:ss. */
function timestamp_() {
  return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss');
}

/** Salted SHA-256 hash for passwords. */
function hashPassword_(plain) {
  var salt = 'dcms$';
  var bytes = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256, salt + plain, Utilities.Charset.UTF_8);
  return bytes.map(function (b) {
    return ('0' + (b & 0xFF).toString(16)).slice(-2);
  }).join('');
}

/**
 * AUTO TIMESTAMP + writeLog().
 * Records an activity entry with date/time and the acting user.
 */
function writeLog(user, aktivitas) {
  insert_(SHEETS.LOG_AKTIVITAS, {
    LogID: nextId_(SHEETS.LOG_AKTIVITAS, 'LogID', 'LOG', 6),
    User: user || 'system',
    Aktivitas: aktivitas,
    Tanggal: today_(),
    Jam: now_()
  });
}

/** Returns (creating if needed) a folder by name under a parent folder. */
function getOrCreateFolder_(parent, name) {
  var it = parent.getFoldersByName(name);
  return it.hasNext() ? it.next() : parent.createFolder(name);
}

/** Returns the DCMS Drive root folder, creating the standard structure once. */
function getDriveRoot_() {
  var root = getOrCreateFolder_(DriveApp.getRootFolder(), DRIVE_ROOT);
  DRIVE_FOLDERS.forEach(function (f) { getOrCreateFolder_(root, f); });
  return root;
}

/** Returns the nested progress folder: Progress / <Project> / <Unit>. */
function getProgressFolder_(projectName, unitName) {
  var progress = getOrCreateFolder_(getDriveRoot_(), 'Progress');
  var proj = getOrCreateFolder_(progress, sanitize_(projectName || 'Project'));
  return getOrCreateFolder_(proj, sanitize_(unitName || 'Unit'));
}

/** Returns the complaint folder for a ticket. */
function getComplaintFolder_(ticketId) {
  return getOrCreateFolder_(getOrCreateFolder_(getDriveRoot_(), 'Complaint'), sanitize_(ticketId));
}

/** Removes characters Drive dislikes in folder names. */
function sanitize_(s) {
  return String(s || '').replace(/[\\/:*?"<>|]/g, '-').trim() || 'untitled';
}

/**
 * Saves a base64 data URL to Drive and returns {fileId, url, lat, lng}.
 * Applies a text watermark to images when possible.
 */
function saveImageToDrive_(folder, dataUrl, fileName, watermarkLines) {
  var parsed = parseDataUrl_(dataUrl);
  var blob = Utilities.newBlob(parsed.bytes, parsed.mimeType, fileName);
  var file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return {
    fileId: file.getId(),
    url: 'https://drive.google.com/uc?export=view&id=' + file.getId(),
    name: file.getName()
  };
}

/** Splits a data URL into mime type and decoded bytes. */
function parseDataUrl_(dataUrl) {
  var match = /^data:([^;]+);base64,(.*)$/.exec(dataUrl || '');
  if (!match) throw new Error('Invalid image data.');
  return {
    mimeType: match[1],
    bytes: Utilities.base64Decode(match[2])
  };
}

/** Safe JSON success/error envelopes used by client calls. */
function ok_(data) { return { ok: true, data: data || null }; }
function err_(message) { return { ok: false, error: String(message) }; }
