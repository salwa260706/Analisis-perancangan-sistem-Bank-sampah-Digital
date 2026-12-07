/* Bank Sampah Digital — REST API GAS murni. */
var APP_VERSION = '1.0.0';
var SESI_MILIDETIK = 12 * 60 * 60 * 1000;
var BATAS_BARIS_DATA = 20000;
var _PROP_MEMO = null;
var _CACHE_HIT = false;

var SKEMA = {
  Users: ['UserID', 'FullName', 'Phone', 'PINHash', 'PINSalt', 'Role', 'Status', 'MemberID', 'CreatedAt', 'UpdatedAt', 'SessionRevokedAt'],
  Members: ['MemberID', 'UserID', 'MemberNo', 'FullName', 'Phone', 'Address', 'JoinedAt', 'Status', 'ConsentWA', 'ConsentEmail', 'ConsentWAAt', 'ConsentEmailAt', 'CreatedAt', 'UpdatedAt', 'Email'],
  Categories: ['CategoryID', 'Name', 'Unit', 'Active', 'CreatedAt', 'UpdatedAt'],
  Prices: ['PriceID', 'CategoryID', 'PricePerUnit', 'EffectiveFrom', 'Status', 'CreatedAt', 'UpdatedAt'],
  Deposits: ['DepositID', 'MemberID', 'CreatedAt', 'StaffUserID', 'Status', 'Note', 'IdempotencyKey', 'TotalValue', 'TotalWeight', 'ReviewedBy', 'ReviewedAt'],
  DepositDetails: ['DetailID', 'DepositID', 'CategoryID', 'Weight', 'UnitPrice', 'Value'],
  Scans: ['ScanID', 'DepositID', 'DetailID', 'SuggestedCategoryID', 'Confidence', 'ConfirmedCategoryID', 'Status', 'CreatedAt', 'PhotoFileID'],
  DepositLocations: ['LocationID', 'DepositID', 'LocationType', 'Name', 'Address', 'Latitude', 'Longitude', 'Accuracy', 'LocationAt', 'Consent', 'CreatedAt'],
  Withdrawals: ['WithdrawalID', 'MemberID', 'CreatedAt', 'StaffUserID', 'Status', 'Note', 'IdempotencyKey', 'Amount', 'ReviewedBy', 'ReviewedAt'],
  AuditLog: ['AuditID', 'At', 'UserID', 'Action', 'Entity', 'EntityID', 'Reason', 'SummaryJSON'],
  CRMContacts: ['ContactID', 'Name', 'Email', 'Phone', 'Segment', 'Source', 'RefID', 'Tags', 'WAStatus', 'LastWAValidation', 'EmailValid', 'OptOut', 'ConsentWA', 'ConsentEmail', 'ConsentWAAt', 'ConsentEmailAt', 'Notes', 'MessagesSent', 'LastContactAt', 'CreatedAt', 'UpdatedAt'],
  CRMInteractions: ['InteractionID', 'ContactID', 'Channel', 'Direction', 'Summary', 'RefID', 'ActorUserID', 'CreatedAt'],
  Notifications: ['NotificationID', 'Channel', 'Recipient', 'Name', 'Subject', 'Message', 'Event', 'RefID', 'Status', 'Attempts', 'Response', 'CreatedAt', 'SentAt', 'ClaimedAt', 'ContactID'],
  WACampaigns: ['CampaignID', 'Name', 'Message', 'Channel', 'Segment', 'QueuedCount', 'CreatedBy', 'CreatedAt', 'Status']
};

function prop_(key, fallback) {
  if (_PROP_MEMO === null) _PROP_MEMO = PropertiesService.getScriptProperties().getProperties();
  var value = _PROP_MEMO[key];
  return value === undefined || value === null || value === '' ? (fallback === undefined ? '' : fallback) : value;
}

function setProp_(key, value) {
  PropertiesService.getScriptProperties().setProperty(key, String(value));
  if (_PROP_MEMO !== null) _PROP_MEMO[key] = String(value);
}

function setProps_(values) {
  PropertiesService.getScriptProperties().setProperties(values);
  if (_PROP_MEMO !== null) {
    Object.keys(values).forEach(function (key) { _PROP_MEMO[key] = String(values[key]); });
  }
}

function delProp_(key) {
  PropertiesService.getScriptProperties().deleteProperty(key);
  if (_PROP_MEMO !== null) delete _PROP_MEMO[key];
}

function publicError_(message) {
  var error = new Error(message);
  error.apiPublic = true;
  throw error;
}

function response_(success, data, message, startedAt, cached) {
  var result = {
    success: success,
    meta: {
      ms: Date.now() - startedAt,
      version: APP_VERSION,
      cached: !!cached
    }
  };
  if (data !== undefined) result.data = data;
  if (message) result.message = message;
  return ContentService.createTextOutput(JSON.stringify(result))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  return response_(false, undefined, 'Gunakan POST text/plain dengan action pada body.', Date.now(), false);
}

function doPost(event) {
  var startedAt = Date.now();
  var body;
  _CACHE_HIT = false;
  try {
    var raw = event && event.postData ? event.postData.contents : '';
    if (!raw || raw.length > 6000000) publicError_('Permintaan kosong atau melebihi batas ukuran.');
    body = JSON.parse(raw);
    if (!body || Object.prototype.toString.call(body) !== '[object Object]') {
      publicError_('Format permintaan tidak valid.');
    }
    var result = dispatch_(body);
    return response_(true, result, '', startedAt, _CACHE_HIT);
  } catch (error) {
    var message = error && error.apiPublic ? error.message : 'Terjadi kesalahan server. Silakan coba kembali.';
    return response_(false, undefined, message, startedAt, _CACHE_HIT);
  }
}

function dispatch_(body) {
  var action = String(body.action || '');
  var data = body.data && Object.prototype.toString.call(body.data) === '[object Object]' ? body.data : {};
  if (action === 'auth.login') return login_(data);
  if (action === 'auth.register') return register_(data);
  if (action === 'auth.me') return authMe_(body.token);
  if (action === 'auth.logout') return logout_(body.token);
  if (action === 'app.boot') return appBoot_(body.token);

  var session = requireSession_(body.token);
  switch (action) {
    case 'dashboard.summary': return dashboardSummary_(session, data);
    case 'members.list': return membersList_(session, data);
    case 'members.get': return membersGet_(session, data);
    case 'members.create': return membersCreate_(session, data);
    case 'members.update': return membersUpdate_(session, data);
    case 'users.list': return usersList_(session, data);
    case 'users.create': return usersCreate_(session, data);
    case 'users.update': return usersUpdate_(session, data);
    case 'categories.list': return categoriesList_(session, data);
    case 'categories.create': return categoryCreate_(session, data);
    case 'categories.update': return categoryUpdate_(session, data);
    case 'prices.list': return pricesList_(session, data);
    case 'prices.create': return priceCreate_(session, data);
    case 'deposits.create': return depositCreate_(session, data);
    case 'deposits.list': return depositsList_(session, data);
    case 'deposits.review': return depositReview_(session, data);
    case 'withdrawals.create': return withdrawalCreate_(session, data);
    case 'withdrawals.list': return withdrawalsList_(session, data);
    case 'withdrawals.review': return withdrawalReview_(session, data);
    case 'transactions.list': return transactionsList_(session, data);
    case 'reports.summary': return reportSummary_(session, data);
    case 'reports.transactions': return reportTransactions_(session, data);
    case 'scan.classify': return classifyWaste_(session, data);
    case 'scans.list': return scansList_(session, data);
    case 'scan.confirm': return scanConfirm_(session, data);
    case 'notifications.list': return notificationsList_(session, data);
    case 'notifications.telemetry': return notificationsTelemetry_(session);
    case 'notifications.queue': return crmCampaignQueue_(session, data);
    case 'notifications.settings': return notificationSettings_(session, data);
    case 'crm.contacts.list': return crmContactsList_(session, data);
    case 'crm.contacts.create': return crmContactCreate_(session, data);
    case 'crm.contacts.update': return crmContactUpdate_(session, data);
    case 'crm.interactions.list': return crmInteractionsList_(session, data);
    case 'crm.interactions.create': return crmInteractionCreate_(session, data);
    case 'crm.campaigns.list': return crmCampaignsList_(session, data);
    case 'crm.campaign.queue': return crmCampaignQueue_(session, data);
    default: publicError_('Action tidak dikenal.');
  }
}

function spreadsheet_() {
  var id = prop_('SPREADSHEET_ID');
  if (!id) throw new Error('Konfigurasi spreadsheet belum tersedia.');
  return SpreadsheetApp.openById(id);
}

function sheet_(name) {
  var sheet = spreadsheet_().getSheetByName(name);
  if (!sheet) throw new Error('Sheet database belum disiapkan: ' + name);
  return sheet;
}

function ensureSheet_(spreadsheet, name, headers) {
  var sheet = spreadsheet.getSheetByName(name);
  if (!sheet) sheet = spreadsheet.insertSheet(name);
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.setFrozenRows(1);
    if (name === 'Users' || name === 'Members' || name === 'CRMContacts') {
      var phoneColumn = headers.indexOf('Phone') + 1;
      if (phoneColumn > 0) sheet.getRange(1, phoneColumn, sheet.getMaxRows(), 1).setNumberFormat('@');
    }
  } else {
    var existing = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(String);
    if (existing.join('\u001f') !== headers.join('\u001f')) {
      throw new Error('Header sheet ' + name + ' tidak cocok; setup tidak mengubah data yang ada.');
    }
  }
  return sheet;
}

function setupAppEnvironment() {
  var spreadsheetId = prop_('SPREADSHEET_ID');
  if (!spreadsheetId) throw new Error('Buat spreadsheet, lalu isi Script Property SPREADSHEET_ID terlebih dahulu.');
  var spreadsheet = SpreadsheetApp.openById(spreadsheetId);
  Object.keys(SKEMA).forEach(function (name) { ensureSheet_(spreadsheet, name, SKEMA[name]); });
  if (!prop_('SESSION_SECRET')) {
    setProp_('SESSION_SECRET', generateSecret_());
  }
  pasangPemicuNotif_();
}

function pasangPemicuNotif_() {
  var found = ScriptApp.getProjectTriggers().some(function (trigger) {
    return trigger.getHandlerFunction() === 'prosesAntrianNotif';
  });
  if (!found) ScriptApp.newTrigger('prosesAntrianNotif').timeBased().everyMinutes(1).create();
}

function initializeSecret_(key) {
  var value = prop_(key);
  if (!value) {
    value = generateSecret_();
    setProp_(key, value);
  }
  return value;
}

function generateSecret_() {
  var entropy = Utilities.getUuid() + Utilities.getUuid() + Utilities.getUuid();
  return Utilities.base64EncodeWebSafe(
    Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, entropy)
  ).replace(/=+$/, '');
}

function nowIso_() {
  return new Date().toISOString();
}

function newId_(prefix) {
  return prefix + '_' + Utilities.getUuid().replace(/-/g, '');
}

function asText_(value, maxLength, label) {
  var result = String(value === undefined || value === null ? '' : value).trim();
  if (result.length > maxLength) publicError_((label || 'Nilai') + ' terlalu panjang.');
  return result;
}

function asPositiveNumber_(value, label) {
  var number = Number(value);
  if (!isFinite(number) || number <= 0) publicError_((label || 'Nilai') + ' harus lebih besar dari nol.');
  return number;
}

function normalizePhone_(value) {
  var phone = String(value || '').replace(/[^\d+]/g, '');
  phone = phone.replace(/^\+/, '');
  if (phone.indexOf('00') === 0) phone = phone.slice(2);
  if (phone.indexOf('62') === 0) phone = '0' + phone.slice(2);
  if (phone && phone.charAt(0) !== '0') phone = '0' + phone;
  if (phone && !/^0\d{8,14}$/.test(phone)) publicError_('Format nomor telepon tidak valid.');
  return phone;
}

function phoneTo62_(phone) {
  return '62' + normalizePhone_(phone).replace(/^0/, '');
}

function toBool_(value) {
  return value === true || String(value).toLowerCase() === 'true' || String(value).toUpperCase() === 'YA';
}

function isActive_(value) {
  return String(value || '').toLowerCase() === 'aktif' || String(value || '').toLowerCase() === 'ya' || value === true;
}

function rows_(name, maxRows) {
  var sheet = sheet_(name);
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) return [];
  var count = lastRow - 1;
  if (maxRows && count > maxRows) publicError_('Data ' + name + ' melebihi batas aman. Persempit rentang atau arsipkan data lama.');
  return sheet.getRange(2, 1, count, sheet.getLastColumn()).getValues();
}

function objects_(name, maxRows) {
  var sheet = sheet_(name);
  var headers = SKEMA[name];
  return rows_(name, maxRows).map(function (row, index) {
    var object = { _row: index + 2 };
    headers.forEach(function (header, column) { object[header] = row[column]; });
    return object;
  });
}

function appendRows_(name, rows) {
  if (!rows || !rows.length) return;
  var sheet = sheet_(name);
  var start = sheet.getLastRow() + 1;
  sheet.getRange(start, 1, rows.length, SKEMA[name].length).setValues(rows);
}

function toRow_(name, object) {
  return SKEMA[name].map(function (header) {
    return object[header] === undefined || object[header] === null ? '' : object[header];
  });
}

function updateFields_(name, rowNumber, fields) {
  var sheet = sheet_(name);
  var headers = SKEMA[name];
  var row = sheet.getRange(rowNumber, 1, 1, headers.length).getValues()[0];
  Object.keys(fields).forEach(function (key) {
    var column = headers.indexOf(key);
    if (column < 0) throw new Error('Kolom update tidak dikenal.');
    row[column] = fields[key];
  });
  sheet.getRange(rowNumber, 1, 1, headers.length).setValues([row]);
}

function rowObject_(name, rowNumber) {
  var values = sheet_(name).getRange(rowNumber, 1, 1, SKEMA[name].length).getValues()[0];
  var result = { _row: rowNumber };
  SKEMA[name].forEach(function (header, column) { result[header] = values[column]; });
  return result;
}

function findBy_(name, field, value, maxRows) {
  var rows = objects_(name, maxRows || BATAS_BARIS_DATA);
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i][field]) === String(value)) return rows[i];
  }
  return null;
}

function findUserByIdentifier_(identifier) {
  var normalized = String(identifier || '').trim().toLowerCase();
  var phone = /^[+\d()\s-]+$/.test(String(identifier || '')) ? normalizePhone_(identifier) : '';
  var email = normalized.indexOf('@') >= 0 ? normalizeEmail_(identifier) : '';
  var users = objects_('Users', 5000);
  for (var i = 0; i < users.length; i++) {
    if (phone && normalizePhone_(users[i].Phone) === phone) return users[i];
  }
  var members = objects_('Members', BATAS_BARIS_DATA);
  for (var j = 0; j < members.length; j++) {
    if ((email && String(members[j].Email || '').trim().toLowerCase() === email) ||
        String(members[j].MemberNo || '').trim().toLowerCase() === normalized) {
      if (!members[j].UserID && !members[j].MemberID) continue;
      for (var u = 0; u < users.length; u++) {
        if (members[j].UserID && String(users[u].UserID) === String(members[j].UserID) ||
            members[j].MemberID && String(users[u].MemberID) === String(members[j].MemberID)) return users[u];
      }
    }
  }
  return null;
}

function secureEqual_(left, right) {
  left = String(left || '');
  right = String(right || '');
  if (left.length !== right.length) return false;
  var mismatch = 0;
  for (var i = 0; i < left.length; i++) mismatch |= left.charCodeAt(i) ^ right.charCodeAt(i);
  return mismatch === 0;
}

function pinHash_(pin, salt) {
  var digest = String(pin) + String(salt);
  for (var i = 0; i < 5000; i++) {
    digest = Utilities.base64EncodeWebSafe(
      Utilities.computeHmacSha256Signature(digest, String(salt))
    ).replace(/=+$/, '');
  }
  return digest;
}

function sessionSecret_() {
  return initializeSecret_('SESSION_SECRET');
}

function signToken_(claims) {
  var payload = Utilities.base64EncodeWebSafe(JSON.stringify(claims)).replace(/=+$/, '');
  var signature = Utilities.base64EncodeWebSafe(
    Utilities.computeHmacSha256Signature(payload, sessionSecret_())
  ).replace(/=+$/, '');
  return payload + '.' + signature;
}

function verifyToken_(token) {
  try {
    var parts = String(token || '').split('.');
    if (parts.length !== 2) return null;
    var expected = Utilities.base64EncodeWebSafe(
      Utilities.computeHmacSha256Signature(parts[0], sessionSecret_())
    ).replace(/=+$/, '');
    if (!secureEqual_(expected, parts[1])) return null;
    var payload = parts[0];
    while (payload.length % 4) payload += '=';
    var claims = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(payload)).getDataAsString());
    if (!claims.uid || !claims.exp || Number(claims.exp) <= Date.now()) return null;
    return claims;
  } catch (error) {
    return null;
  }
}

function publicUser_(user) {
  var member = user.MemberID ? findBy_('Members', 'MemberID', user.MemberID) : null;
  return {
    id: String(user.UserID),
    name: String(user.FullName || ''),
    phone: String(user.Phone || ''),
    role: String(user.Role || ''),
    memberId: String(user.MemberID || ''),
    memberNo: member ? String(member.MemberNo || '') : ''
  };
}

function login_(data) {
  var identifier = asText_(data.identifier || data.phone || data.memberNo, 254, 'Login');
  var pin = String(data.pin || '');
  if (!identifier || !/^\d{6,12}$/.test(pin)) publicError_('Email, nomor anggota/telepon, dan PIN tidak valid.');
  var throttleKey = 'login_' + Utilities.base64EncodeWebSafe(
    Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, identifier.toLowerCase())
  ).replace(/=+$/, '').slice(0, 32);
  var cache = CacheService.getScriptCache();
  var blocked = Number(cache.get(throttleKey) || 0);
  if (blocked >= 5) publicError_('Terlalu banyak percobaan. Coba lagi dalam 15 menit.');
  var user = findUserByIdentifier_(identifier);
  var candidateHash = pinHash_(pin, user ? user.PINSalt : 'unknown-account-salt');
  var valid = !!user && isActive_(user.Status) && secureEqual_(candidateHash, user.PINHash);
  if (!valid) {
    cache.put(throttleKey, String(blocked + 1), 900);
    publicError_('Kredensial tidak valid.');
  }
  if (String(user.Role).toLowerCase() === 'nasabah') {
    var linkedMember = user.MemberID ? findBy_('Members', 'MemberID', user.MemberID, BATAS_BARIS_DATA) : null;
    if (!linkedMember || !isActive_(linkedMember.Status)) publicError_('Profil nasabah belum aktif atau belum tertaut.');
  }
  cache.remove(throttleKey);
  var now = Date.now();
  var token = signToken_({
    uid: String(user.UserID),
    iat: now,
    exp: now + SESI_MILIDETIK
  });
  return { token: token, expiresAt: new Date(now + SESI_MILIDETIK).toISOString(), user: publicUser_(user) };
}

function register_(data) {
  var name = asText_(data.name, 120, 'Nama');
  var method = String(data.method || '').toLowerCase();
  var identifier = asText_(data.identifier, 254, method === 'email' ? 'Email' : 'Nomor telepon');
  var pin = String(data.pin || '');
  var email = method === 'email' ? normalizeEmail_(identifier) : '';
  var phone = method === 'phone' ? normalizePhone_(identifier) : '';
  if (!name || !/^\d{6,12}$/.test(pin) || !['email', 'phone'].includes(method) ||
      !(email || phone)) {
    publicError_('Nama, email atau nomor telepon, dan PIN 6–12 angka wajib diisi dengan benar.');
  }
  var throttleKey = 'register_' + Utilities.base64EncodeWebSafe(
    Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, identifier.toLowerCase())
  ).replace(/=+$/, '').slice(0, 32);
  var cache = CacheService.getScriptCache();
  var attempts = Number(cache.get(throttleKey) || 0);
  if (attempts >= 3) publicError_('Terlalu banyak percobaan pendaftaran. Coba lagi dalam satu jam.');
  cache.put(throttleKey, String(attempts + 1), 3600);

  var result = lockRun_(function () {
    var users = objects_('Users', 5000);
    var members = objects_('Members', BATAS_BARIS_DATA);
    if (phone && (users.some(function (user) {
      return user.Phone && normalizePhone_(user.Phone) === phone;
    }) || members.some(function (member) {
      return member.Phone && normalizePhone_(member.Phone) === phone;
    }))) publicError_('Nomor telepon sudah terdaftar.');
    if (email && members.some(function (member) {
      return String(member.Email || '').trim().toLowerCase() === email;
    })) publicError_('Email sudah terdaftar.');

    var memberNo;
    do {
      memberNo = 'BS-' + Utilities.getUuid().replace(/-/g, '').slice(0, 10).toUpperCase();
    } while (members.some(function (member) {
      return String(member.MemberNo || '').toUpperCase() === memberNo;
    }));

    var now = nowIso_();
    var memberId = newId_('MBR');
    var userId = newId_('USR');
    var member = {
      MemberID: memberId,
      UserID: '',
      MemberNo: memberNo,
      FullName: name,
      Phone: phone,
      Address: '',
      JoinedAt: now,
      Status: 'Aktif',
      ConsentWA: 'TIDAK',
      ConsentEmail: 'TIDAK',
      ConsentWAAt: '',
      ConsentEmailAt: '',
      CreatedAt: now,
      UpdatedAt: now,
      Email: email
    };
    var credentials = editorOnlyPinHash_(pin);
    var user = {
      UserID: userId,
      FullName: name,
      Phone: phone,
      PINHash: credentials.hash,
      PINSalt: credentials.salt,
      Role: 'nasabah',
      Status: 'Aktif',
      MemberID: memberId,
      CreatedAt: now,
      UpdatedAt: now
    };
    appendRows_('Members', [toRow_('Members', member)]);
    appendRows_('Users', [toRow_('Users', user)]);
    updateFields_('Members', findBy_('Members', 'MemberID', memberId, BATAS_BARIS_DATA)._row, {
      UserID: userId,
      UpdatedAt: nowIso_()
    });
    member.UserID = userId;
    syncCrmMember_(member);
    bumpCache_('members');
    bumpCache_('dashboard');
    audit_(null, 'SELF_REGISTER', 'Users', userId, '', { role: 'nasabah' });
    return login_({ identifier: identifier, pin: pin });
  });
  cache.remove(throttleKey);
  return result;
}

function requireSession_(token) {
  var claims = verifyToken_(token);
  if (!claims) publicError_('Sesi tidak valid atau telah berakhir. Silakan masuk kembali.');
  var user = findBy_('Users', 'UserID', claims.uid, 5000);
  if (!user || !isActive_(user.Status) || Number(claims.iat) < new Date(user.SessionRevokedAt || 0).getTime()) {
    publicError_('Sesi tidak valid atau telah berakhir. Silakan masuk kembali.');
  }
  var role = String(user.Role || '').toLowerCase();
  if (['admin', 'petugas', 'nasabah'].indexOf(role) === -1) publicError_('Peran akun tidak valid.');
  if (role === 'nasabah') {
    var member = user.MemberID ? findBy_('Members', 'MemberID', user.MemberID, BATAS_BARIS_DATA) : null;
    if (!member || !isActive_(member.Status)) publicError_('Akun nasabah belum terhubung ke profil aktif.');
  }
  return {
    userId: String(user.UserID),
    role: role,
    memberId: String(user.MemberID || ''),
    name: String(user.FullName || ''),
    phone: String(user.Phone || '')
  };
}

function logout_(token) {
  var session = requireSession_(token);
  var user = findBy_('Users', 'UserID', session.userId, 5000);
  updateFields_('Users', user._row, { SessionRevokedAt: nowIso_(), UpdatedAt: nowIso_() });
  return { loggedOut: true };
}

function authMe_(token) {
  var session = requireSession_(token);
  return publicUser_(findBy_('Users', 'UserID', session.userId, 5000));
}

function requireRole_(session, roles) {
  if (roles.indexOf(session.role) === -1) publicError_('Anda tidak memiliki izin untuk tindakan ini.');
}

function appBoot_(token) {
  var session = requireSession_(token);
  var user = findBy_('Users', 'UserID', session.userId, 5000);
  return {
    user: publicUser_(user),
    categories: getActiveCategories_(),
    prices: getCurrentPrices_(),
    settings: { currency: 'IDR', version: APP_VERSION }
  };
}

function getActiveCategories_() {
  var version = CacheService.getScriptCache().get('ver_categories') || '0';
  var key = 'categories_' + version;
  var cached = CacheService.getScriptCache().get(key);
  if (cached) {
    _CACHE_HIT = true;
    return JSON.parse(cached);
  }
  var result = objects_('Categories', 5000).filter(function (row) { return isActive_(row.Active); })
    .map(function (row) {
      return { id: String(row.CategoryID), name: String(row.Name), unit: String(row.Unit || 'kg') };
    });
  CacheService.getScriptCache().put(key, JSON.stringify(result), 300);
  return result;
}

function getCurrentPrices_() {
  var version = CacheService.getScriptCache().get('ver_prices') || '0';
  var key = 'prices_' + version + '_' + Utilities.formatDate(new Date(), 'GMT', 'yyyyMMdd');
  var cached = CacheService.getScriptCache().get(key);
  if (cached) {
    _CACHE_HIT = true;
    return JSON.parse(cached);
  }
  var activeCategories = {};
  getActiveCategories_().forEach(function (category) { activeCategories[category.id] = true; });
  var now = new Date();
  var latest = {};
  objects_('Prices', 5000).forEach(function (price) {
    var effective = new Date(price.EffectiveFrom);
    if (!activeCategories[String(price.CategoryID)] || String(price.Status).toLowerCase() !== 'aktif' ||
        isNaN(effective.getTime()) || effective > now) return;
    var previous = latest[String(price.CategoryID)];
    if (!previous || new Date(previous.EffectiveFrom) < effective) latest[String(price.CategoryID)] = price;
  });
  var result = Object.keys(latest).map(function (categoryId) {
    var price = latest[categoryId];
    return {
      id: String(price.PriceID),
      categoryId: categoryId,
      pricePerUnit: Number(price.PricePerUnit),
      effectiveFrom: new Date(price.EffectiveFrom).toISOString()
    };
  });
  CacheService.getScriptCache().put(key, JSON.stringify(result), 300);
  return result;
}

function bumpCache_(scope) {
  try {
    CacheService.getScriptCache().put('ver_' + scope, String(Date.now()) + '_' + Utilities.getUuid(), 21600);
  } catch (error) {
    // Cache invalidation gagal: TTL pendek membatasi data lama, penulisan bisnis tetap berhasil.
  }
}

function listCacheEntry_(scope, session, filters) {
  try {
    var cache = CacheService.getScriptCache();
    var identity = {
      role: session.role,
      userId: session.userId,
      memberId: session.memberId || ''
    };
    var version = cache.get('ver_' + scope) || '0';
    var keyData = JSON.stringify({ scope: scope, version: version, identity: identity, filters: filters });
    var keyHash = Utilities.base64EncodeWebSafe(
      Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, keyData)
    ).replace(/=+$/, '');
    return { cache: cache, key: 'list_' + scope + '_' + keyHash };
  } catch (error) {
    return { cache: null, key: '' };
  }
}

function readListCache_(entry) {
  if (!entry || !entry.cache || !entry.key) return null;
  try {
    var value = entry.cache.get(entry.key);
    if (value === null) return null;
    var parsed = JSON.parse(value);
    _CACHE_HIT = true;
    return parsed;
  } catch (error) {
    return null;
  }
}

function writeListCache_(entry, value) {
  if (!entry || !entry.cache || !entry.key) return;
  try {
    entry.cache.put(entry.key, JSON.stringify(value), 60);
  } catch (error) {
    // Hasil lengkap tetap dikembalikan meski cache penuh/tidak tersedia.
  }
}

function audit_(session, action, entity, entityId, reason, summary) {
  appendRows_('AuditLog', [toRow_('AuditLog', {
    AuditID: newId_('AUD'),
    At: nowIso_(),
    UserID: session ? session.userId : 'SYSTEM',
    Action: action,
    Entity: entity,
    EntityID: entityId || '',
    Reason: redactAuditText_(reason || ''),
    SummaryJSON: JSON.stringify(summary || {})
  })]);
}

function lockRun_(callback) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) publicError_('Sistem sedang memproses transaksi lain. Silakan coba kembali.');
  try {
    return callback();
  } finally {
    lock.releaseLock();
  }
}

function requireMemberAccess_(session, memberId) {
  if (session.role === 'nasabah' && (!session.memberId || String(memberId) !== session.memberId)) {
    publicError_('Data nasabah tidak ditemukan atau Anda tidak memiliki akses.');
  }
  if (session.role === 'nasabah' && !session.memberId) publicError_('Akun nasabah belum terhubung ke profil.');
}

function requireMemberLinked_(session) {
  if (session.role === 'nasabah' && !session.memberId) {
    publicError_('Akun nasabah belum terhubung ke profil. Hubungi admin.');
  }
}

function redactAuditText_(value) {
  return String(value || '').slice(0, 300)
    .replace(/\b(pin|password|passwd|token|secret|api[_ -]?key|kunci)\b(\s*[:=]?\s*)[^\s,;]+/gi, '$1$2[DISAMARKAN]');
}

function rangeFilter_(data) {
  var from = data.from ? new Date(data.from) : new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  var to = data.to ? new Date(data.to) : new Date();
  if (isNaN(from.getTime()) || isNaN(to.getTime()) || from > to) publicError_('Rentang tanggal tidak valid.');
  if (to.getTime() - from.getTime() > 366 * 24 * 60 * 60 * 1000) {
    publicError_('Rentang laporan maksimal 366 hari.');
  }
  to.setHours(23, 59, 59, 999);
  return { from: from, to: to };
}

function dateInRange_(value, range) {
  var date = new Date(value);
  return !isNaN(date.getTime()) && date >= range.from && date <= range.to;
}

function balanceForMember_(memberId) {
  var depositRows = objects_('Deposits', BATAS_BARIS_DATA);
  var withdrawalRows = objects_('Withdrawals', BATAS_BARIS_DATA);
  var deposits = 0;
  var withdrawals = 0;
  depositRows.forEach(function (row) {
    if (String(row.MemberID) === String(memberId) && String(row.Status).toLowerCase() === 'disetujui') {
      deposits += Number(row.TotalValue) || 0;
    }
  });
  withdrawalRows.forEach(function (row) {
    if (String(row.MemberID) === String(memberId) && String(row.Status).toLowerCase() === 'disetujui') {
      withdrawals += Number(row.Amount) || 0;
    }
  });
  return deposits - withdrawals;
}

function memberById_(memberId) {
  var member = findBy_('Members', 'MemberID', memberId, BATAS_BARIS_DATA);
  if (!member || !isActive_(member.Status)) publicError_('Nasabah tidak ditemukan atau tidak aktif.');
  return member;
}

function uniqueIdempotency_(sheetName, key) {
  if (!key || key.length < 8 || key.length > 100) publicError_('idempotencyKey wajib diisi (8–100 karakter).');
  var rows = objects_(sheetName, BATAS_BARIS_DATA);
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i].IdempotencyKey) === key) return rows[i];
  }
  return null;
}

function appendAudit_(session, action, entity, entityId, reason, summary) {
  audit_(session, action, entity, entityId, reason, summary);
}

function canonicalRole_(role) {
  var value = String(role || '').toLowerCase();
  if (['admin', 'petugas', 'nasabah'].indexOf(value) === -1) publicError_('Peran harus admin, petugas, atau nasabah.');
  return value;
}

function editorOnlyPinHash_(pin) {
  var value = String(pin || '');
  if (!/^\d{6,12}$/.test(value)) throw new Error('PIN harus terdiri dari 6–12 angka.');
  var salt = Utilities.getUuid() + Utilities.getUuid();
  return { salt: salt, hash: pinHash_(value, salt) };
}

function createFirstAdmin(fullName, phone, pin) {
  if (objects_('Users', 5000).some(function (user) { return String(user.Role).toLowerCase() === 'admin'; })) {
    throw new Error('Admin sudah tersedia; fungsi ini hanya untuk inisialisasi pertama.');
  }
  var name = String(fullName || '').trim();
  var normalizedPhone = normalizePhone_(phone);
  if (!name || !normalizedPhone) throw new Error('Nama dan nomor telepon admin wajib diisi.');
  var credentials = editorOnlyPinHash_(pin);
  var userId = newId_('USR');
  appendRows_('Users', [toRow_('Users', {
    UserID: userId,
    FullName: name,
    Phone: normalizedPhone,
    PINHash: credentials.hash,
    PINSalt: credentials.salt,
    Role: 'admin',
    Status: 'Aktif',
    CreatedAt: nowIso_(),
    UpdatedAt: nowIso_()
  })]);
  audit_(null, 'ADMIN_INITIALIZED', 'Users', userId, 'Inisialisasi editor', {});
}

function createFirstAdminFromProperties() {
  var properties = PropertiesService.getScriptProperties();
  var fullName = properties.getProperty('INITIAL_ADMIN_NAME');
  var phone = properties.getProperty('INITIAL_ADMIN_PHONE');
  var pin = properties.getProperty('INITIAL_ADMIN_PIN');
  if (!fullName || !phone || !pin) {
    throw new Error('Isi INITIAL_ADMIN_NAME, INITIAL_ADMIN_PHONE, dan INITIAL_ADMIN_PIN di Script Properties terlebih dahulu.');
  }
  try {
    createFirstAdmin(fullName, phone, pin);
  } finally {
    properties.deleteProperty('INITIAL_ADMIN_NAME');
    properties.deleteProperty('INITIAL_ADMIN_PHONE');
    properties.deleteProperty('INITIAL_ADMIN_PIN');
  }
}

function passwordDigest_() {
  return Utilities.base64EncodeWebSafe(
    Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid() + Utilities.getUuid())
  ).replace(/=+$/, '');
}
