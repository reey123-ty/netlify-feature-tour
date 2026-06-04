/**
 * Auth.gs - Authentication, sessions and role-based access control.
 *
 * Sessions are stored server-side in the script CacheService keyed by an
 * opaque token; the client keeps only the token.
 */

/**
 * login(email, password) -> {ok, data:{token, user}}
 * Verifies credentials and returns a session token.
 */
function login(email, password) {
  try {
    email = String(email || '').trim().toLowerCase();
    var user = findWhere_(SHEETS.USER, function (u) {
      return String(u.Email || '').trim().toLowerCase() === email;
    })[0];

    if (!user) return err_('Email tidak terdaftar.');
    if (String(user.Status).toUpperCase() !== 'AKTIF') return err_('Akun tidak aktif.');
    if (user.Password !== hashPassword_(password)) return err_('Password salah.');

    var token = Utilities.getUuid();
    var session = {
      userId: user.UserID,
      nama: user.Nama,
      email: user.Email,
      role: user.Role
    };
    CacheService.getScriptCache().put('sess_' + token, JSON.stringify(session), SESSION_TTL_SECONDS);
    writeLog(user.Email, 'Login');
    return ok_({ token: token, user: session });
  } catch (e) {
    return err_(e.message);
  }
}

/** logout(token) - invalidates a session. */
function logout(token) {
  var s = getSession_(token);
  if (s) writeLog(s.email, 'Logout');
  CacheService.getScriptCache().remove('sess_' + token);
  return ok_(true);
}

/** Returns the session object for a token, or null. */
function getSession_(token) {
  if (!token) return null;
  var raw = CacheService.getScriptCache().get('sess_' + token);
  return raw ? JSON.parse(raw) : null;
}

/** Throws unless the token is valid; returns the session. */
function requireSession_(token) {
  var s = getSession_(token);
  if (!s) throw new Error('Sesi berakhir. Silakan login kembali.');
  return s;
}

/** Throws unless the session's role is in the allowed list. */
function requireRole_(token, allowedRoles) {
  var s = requireSession_(token);
  if (allowedRoles.indexOf(s.role) === -1) {
    throw new Error('Akses ditolak untuk role ' + s.role + '.');
  }
  return s;
}

/** Client-callable: returns the current user for a token. */
function whoami(token) {
  var s = getSession_(token);
  return s ? ok_(s) : err_('No session');
}

/**
 * Admin helper to create users (run from editor or by OWNER/MANAGER).
 * createUser(token, {nama,email,noHP,password,role})
 */
function createUser(token, payload) {
  try {
    requireRole_(token, [ROLES.OWNER, ROLES.MANAGER]);
    var email = String(payload.email || '').trim().toLowerCase();
    if (findWhere_(SHEETS.USER, function (u) {
      return String(u.Email).toLowerCase() === email;
    }).length) {
      return err_('Email sudah digunakan.');
    }
    var user = {
      UserID: nextId_(SHEETS.USER, 'UserID', 'U', 4),
      Nama: payload.nama,
      Email: email,
      NoHP: payload.noHP || '',
      Password: hashPassword_(payload.password || 'password123'),
      Role: payload.role || ROLES.KONSUMEN,
      Status: 'AKTIF'
    };
    insert_(SHEETS.USER, user);
    writeLog(getSession_(token).email, 'Membuat user ' + email);
    delete user.Password;
    return ok_(user);
  } catch (e) {
    return err_(e.message);
  }
}
