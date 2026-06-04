/**
 * Database.gs - Thin data-access layer over Google Sheets.
 *
 * Every record is treated as an object keyed by the column headers defined in
 * SCHEMA. These helpers hide the row/column math from the rest of the code.
 */

/** Returns the database Spreadsheet. */
function getSS_() {
  if (SPREADSHEET_ID) {
    return SpreadsheetApp.openById(SPREADSHEET_ID);
  }
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw new Error('No bound spreadsheet found. Set SPREADSHEET_ID in Config.gs.');
  }
  return ss;
}

/** Returns a sheet by name, creating it (with headers) if it is missing. */
function getSheet_(name) {
  var ss = getSS_();
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    var headers = SCHEMA[name];
    if (headers) {
      sheet.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
      sheet.setFrozenRows(1);
    }
  }
  return sheet;
}

/** Returns the header row of a sheet as an array. */
function getHeaders_(name) {
  return SCHEMA[name] || getSheet_(name).getRange(1, 1, 1, getSheet_(name).getLastColumn()).getValues()[0];
}

/** Reads every row of a sheet as an array of objects. */
function readAll_(name) {
  var sheet = getSheet_(name);
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  var headers = getHeaders_(name);
  var values = sheet.getRange(2, 1, lastRow - 1, headers.length).getValues();
  return values.map(function (row, i) {
    return rowToObject_(headers, row, i + 2);
  });
}

/** Converts a raw row array into a keyed object, tagging its sheet row index. */
function rowToObject_(headers, row, rowIndex) {
  var obj = {};
  headers.forEach(function (h, idx) {
    obj[h] = row[idx];
  });
  obj._row = rowIndex;
  return obj;
}

/** Returns rows matching a predicate function. */
function findWhere_(name, predicate) {
  return readAll_(name).filter(predicate);
}

/** Returns the first row whose keyField equals value, or null. */
function findById_(name, keyField, value) {
  var rows = readAll_(name);
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i][keyField]) === String(value)) return rows[i];
  }
  return null;
}

/** Appends an object as a new row. Missing fields become empty strings. */
function insert_(name, obj) {
  var sheet = getSheet_(name);
  var headers = getHeaders_(name);
  var row = headers.map(function (h) {
    return obj.hasOwnProperty(h) ? obj[h] : '';
  });
  sheet.appendRow(row);
  return obj;
}

/** Updates the sheet row referenced by obj._row with the given field map. */
function update_(name, rowIndex, fields) {
  var sheet = getSheet_(name);
  var headers = getHeaders_(name);
  var current = sheet.getRange(rowIndex, 1, 1, headers.length).getValues()[0];
  headers.forEach(function (h, idx) {
    if (fields.hasOwnProperty(h)) current[idx] = fields[h];
  });
  sheet.getRange(rowIndex, 1, 1, headers.length).setValues([current]);
}

/** Deletes the given sheet row. */
function remove_(name, rowIndex) {
  getSheet_(name).deleteRow(rowIndex);
}

/** Generates a sequential, prefixed ID (e.g. PRJ0001) for a sheet. */
function nextId_(name, keyField, prefix, pad) {
  pad = pad || 4;
  var rows = readAll_(name);
  var max = 0;
  rows.forEach(function (r) {
    var raw = String(r[keyField] || '');
    var num = parseInt(raw.replace(/[^0-9]/g, ''), 10);
    if (!isNaN(num) && num > max) max = num;
  });
  var next = max + 1;
  var padded = ('0000000000' + next).slice(-pad);
  return prefix + padded;
}
