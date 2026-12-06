const SHEET_NASABAH = 'Nasabah';
const SHEET_TRANSAKSI = 'Transaksi';

function doGet(e) {
  try {
    const action = e.parameter.action;
    const idNasabah = (e.parameter.idNasabah || '').toUpperCase();

    if (action === 'getData' && idNasabah) {
      const ss = SpreadsheetApp.getActiveSpreadsheet();
      const sheetNasabah = ss.getSheetByName(SHEET_NASABAH);
      const sheetTransaksi = ss.getSheetByName(SHEET_TRANSAKSI);

      const dataNasabah = sheetNasabah.getDataRange().getValues();
      let saldo = 0;
      for (let i = 1; i < dataNasabah.length; i++) {
        if (String(dataNasabah[i][0]).toUpperCase() === idNasabah) {
          saldo = Number(dataNasabah[i][2]) || 0;
          break;
        }
      }

      const dataTrx = sheetTransaksi.getDataRange().getValues();
      const riwayat = [];
      for (let i = dataTrx.length - 1; i >= 1; i--) {
        if (String(dataTrx[i][1]).toUpperCase() === idNasabah) {
          riwayat.push({
            id: String(dataTrx[i][0]),
            jenis: String(dataTrx[i][3]),
            berat: Number(dataTrx[i][4]),
            nominal: Number(dataTrx[i][5]),
            tanggal: String(dataTrx[i][6]),
          });
        }
      }

      return jsonResponse({ status: 'success', saldo, riwayat });
    }

    return jsonResponse({ status: 'error', message: 'Parameter tidak valid' });
  } catch (err) {
    return jsonResponse({ status: 'error', message: err.toString() });
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);

  try {
    const payload = JSON.parse(e.postData.contents);
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheetNasabah = ss.getSheetByName(SHEET_NASABAH);
    const sheetTransaksi = ss.getSheetByName(SHEET_TRANSAKSI);

    if (payload.action === 'setor') {
      const { id, idNasabah, nama, jenis, berat, nominal, tanggal, saldoBaru } = payload;

      sheetTransaksi.appendRow([id, idNasabah, nama, jenis, berat, nominal, tanggal]);

      const dataNasabah = sheetNasabah.getDataRange().getValues();
      let ditemukan = false;
      for (let i = 1; i < dataNasabah.length; i++) {
        if (String(dataNasabah[i][0]).toUpperCase() === idNasabah.toUpperCase()) {
          sheetNasabah.getRange(i + 1, 2).setValue(nama);
          sheetNasabah.getRange(i + 1, 3).setValue(saldoBaru);
          sheetNasabah.getRange(i + 1, 4).setValue(new Date());
          ditemukan = true;
          break;
        }
      }

      if (!ditemukan) {
        sheetNasabah.appendRow([idNasabah, nama, saldoBaru, new Date()]);
      }

      return jsonResponse({ status: 'success', message: 'Tersimpan ke Google Sheets' });
    }

    return jsonResponse({ status: 'error', message: 'Action tidak dikenali' });
  } catch (err) {
    return jsonResponse({ status: 'error', message: err.toString() });
  } finally {
    lock.releaseLock();
  }
}

function jsonResponse(data) {
  return ContentService.createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}
