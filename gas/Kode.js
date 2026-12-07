const SHEET_USERS = 'Users';
const SHEET_NASABAH = 'Nasabah';
const SHEET_TRANSAKSI = 'Transaksi';

// JALANKAN FUNGSI INI SEKALI SAJA UNTUK MEMBUAT SHEET OTOMATIS
function setupSheets() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  
  let sUsers = ss.getSheetByName(SHEET_USERS) || ss.insertSheet(SHEET_USERS);
  if (sUsers.getLastRow() === 0) {
    sUsers.appendRow(['Nama', 'No_HP', 'PIN', 'Role', 'ID_Nasabah']);
    sUsers.appendRow(['Admin', '08123456789', '123456', 'admin', 'ADM001']);
  }

  let sNasabah = ss.getSheetByName(SHEET_NASABAH) || ss.insertSheet(SHEET_NASABAH);
  if (sNasabah.getLastRow() === 0) {
    sNasabah.appendRow(['ID_Nasabah', 'Nama', 'Total_Saldo', 'Terakhir_Update']);
  }

  let sTrx = ss.getSheetByName(SHEET_TRANSAKSI) || ss.insertSheet(SHEET_TRANSAKSI);
  if (sTrx.getLastRow() === 0) {
    sTrx.appendRow(['ID_Transaksi', 'ID_Nasabah', 'Nama', 'Jenis', 'Berat', 'Nominal', 'Tanggal']);
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const payload = JSON.parse(e.postData.contents);
    const action = payload.action || '';
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sUsers = ss.getSheetByName(SHEET_USERS);
    const sNasabah = ss.getSheetByName(SHEET_NASABAH);
    const sTrx = ss.getSheetByName(SHEET_TRANSAKSI);

    // 1. FITUR DAFTAR AKUN BARU
    if (action === 'register' || action === 'auth.register') {
      const nama = String(payload.name || payload.nama || '').trim();
      const phone = String(payload.phone || payload.noHp || '').trim();
      const pin = String(payload.pin || payload.password || '').trim();
      const role = String(payload.role || 'nasabah').toLowerCase();

      if (!nama || !pin) {
        return jsonResponse({ success: false, status: 'error', message: 'Nama dan PIN wajib diisi.' });
      }

      const users = sUsers.getDataRange().getValues();
      for (let i = 1; i < users.length; i++) {
        if (String(users[i][0]).toLowerCase() === nama.toLowerCase() || (phone && String(users[i][1]) === phone)) {
          return jsonResponse({ success: false, status: 'error', message: 'Nama atau Nomor HP sudah terdaftar.' });
        }
      }

      const idNasabah = 'NSB' + String(users.length).padStart(3, '0');
      sUsers.appendRow([nama, phone, pin, role, idNasabah]);
      sNasabah.appendRow([idNasabah, nama, 0, new Date()]);

      return jsonResponse({
        success: true,
        status: 'success',
        message: 'Pendaftaran berhasil! Silakan masuk.',
        data: { user: { name: nama, phone: phone, role: role, memberId: idNasabah } }
      });
    }

    // 2. FITUR MASUK / LOGIN
    if (action === 'login' || action === 'auth.login') {
      const loginId = String(payload.name || payload.nama || payload.phone || '').trim().toLowerCase();
      const pin = String(payload.pin || payload.password || '').trim();
      const users = sUsers.getDataRange().getValues();

      for (let i = 1; i < users.length; i++) {
        const uNama = String(users[i][0]).trim().toLowerCase();
        const uPhone = String(users[i][1]).trim().toLowerCase();
        const uPin = String(users[i][2]).trim();
        if ((uNama === loginId || uPhone === loginId) && uPin === pin) {
          return jsonResponse({
            success: true,
            status: 'success',
            data: {
              token: 'token-' + Date.now(),
              user: { name: users[i][0], phone: users[i][1], role: users[i][3], memberId: users[i][4] }
            }
          });
        }
      }
      return jsonResponse({ success: false, status: 'error', message: 'Nama/No HP atau PIN salah.' });
    }

    // 3. FITUR SETOR SAMPAH
    if (action === 'setor' || action === 'deposits.create') {
      const { id, idNasabah, nama, jenis, berat, nominal, tanggal, saldoBaru } = payload;
      sTrx.appendRow([id || 'TRX-' + Date.now(), idNasabah, nama, jenis, berat, nominal, tanggal || new Date()]);

      const dataNasabah = sNasabah.getDataRange().getValues();
      let ketemu = false;
      for (let i = 1; i < dataNasabah.length; i++) {
        if (String(dataNasabah[i][0]).toUpperCase() === String(idNasabah).toUpperCase()) {
          sNasabah.getRange(i + 1, 2).setValue(nama);
          sNasabah.getRange(i + 1, 3).setValue(saldoBaru);
          sNasabah.getRange(i + 1, 4).setValue(new Date());
          ketemu = true;
          break;
        }
      }
      if (!ketemu) sNasabah.appendRow([idNasabah, nama, saldoBaru, new Date()]);

      return jsonResponse({ success: true, status: 'success', message: 'Tersimpan ke Google Sheets' });
    }

    return jsonResponse({ success: false, status: 'error', message: 'Perintah tidak dikenali: ' + action });
  } catch (err) {
    return jsonResponse({ success: false, status: 'error', message: err.toString() });
  } finally {
    lock.releaseLock();
  }
}

function doGet(e) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sNasabah = ss.getSheetByName(SHEET_NASABAH);
  const sTrx = ss.getSheetByName(SHEET_TRANSAKSI);
  const idNasabah = (e.parameter.idNasabah || '').toUpperCase();

  if (e.parameter.action === 'getData' && idNasabah) {
    const dataNasabah = sNasabah.getDataRange().getValues();
    let saldo = 0;
    for (let i = 1; i < dataNasabah.length; i++) {
      if (String(dataNasabah[i][0]).toUpperCase() === idNasabah) {
        saldo = Number(dataNasabah[i][2]) || 0;
        break;
      }
    }
    const dataTrx = sTrx.getDataRange().getValues();
    const riwayat = [];
    for (let i = dataTrx.length - 1; i >= 1; i--) {
      if (String(dataTrx[i][1]).toUpperCase() === idNasabah) {
        riwayat.push({ id: dataTrx[i][0], jenis: dataTrx[i][3], berat: dataTrx[i][4], nominal: dataTrx[i][5], tanggal: dataTrx[i][6] });
      }
    }
    return jsonResponse({ success: true, status: 'success', saldo, riwayat });
  }
  return jsonResponse({ success: true, status: 'ready', message: 'Backend Bank Sampah Aktif' });
}

function jsonResponse(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}