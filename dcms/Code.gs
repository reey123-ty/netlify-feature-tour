/**
 * Code.gs - Web App entrypoint.
 *
 * The frontend is a single-page app served from Index.html; all backend
 * functions are reached via google.script.run from the client. include() lets
 * HTML templates pull in shared partials (CSS, JS, page sections).
 */

/** Serves the SPA shell. */
function doGet(e) {
  var tmpl = HtmlService.createTemplateFromFile('Index');
  tmpl.webAppUrl = ScriptApp.getService().getUrl();
  return tmpl.evaluate()
    .setTitle('DCMS - Construction Monitoring')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=1')
    .setFaviconUrl('https://ssl.gstatic.com/docs/script/images/favicon.ico');
}

/**
 * Includes another HTML file's content (for CSS/JS/partials).
 * Uses template evaluation so nested includes (e.g. JavaScript -> Pages) are
 * processed too; otherwise the literal "<?!= include(...) ?>" would leak into
 * the page and break the inline script.
 */
function include(filename) {
  return HtmlService.createTemplateFromFile(filename).evaluate().getContent();
}

/** Convenience for the client to discover roles/enums in one round-trip. */
function getBootstrap(token) {
  try {
    var s = requireSession_(token);
    return ok_({
      user: s,
      roles: ROLES,
      unitStatus: UNIT_STATUS,
      komplainStatus: KOMPLAIN_STATUS,
      qcStatus: QC_STATUS,
      qcItems: QC_ITEMS,
      tahap: readAll_(SHEETS.MASTER_TAHAP),
      setting: companySetting_()
    });
  } catch (e) {
    return err_(e.message);
  }
}
