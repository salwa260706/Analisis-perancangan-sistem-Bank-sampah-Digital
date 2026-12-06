var MIGRASI_SKIP = {
  Users: true,
  Notifications: true,
  WACampaigns: true
};

function migrasiDryRun(sourceIdOrUrl) {
  return migrasiJalankan(sourceIdOrUrl, true);
}

function migrasiJalankan(sourceIdOrUrl, dryRun) {
  if (!sourceIdOrUrl) throw new Error('ID atau URL spreadsheet sumber wajib diisi.');
  if (dryRun !== undefined && typeof dryRun !== 'boolean') {
    throw new Error('Parameter dryRun harus boolean; gunakan false secara eksplisit untuk menulis.');
  }
  var applyChanges = dryRun === false;
  var source = openSource_(sourceIdOrUrl);
  var target = spreadsheet_();
  var summary = {
    dryRun: !applyChanges,
    source: 'Spreadsheet sumber tervalidasi',
    sheets: [],
    totals: { inserted: 0, updated: 0, skipped: 0, absent: 0 }
  };
  var pendingPlans = [];
  var lock = LockService.getScriptLock();
  if (applyChanges && !lock.tryLock(10000)) throw new Error('Sistem sedang sibuk; migrasi belum dijalankan.');
  try {
    Object.keys(SKEMA).forEach(function (name) {
      if (MIGRASI_SKIP[name]) {
        summary.sheets.push({ name: name, skipped: 'dilewati demi keamanan dan mencegah pengiriman ulang' });
        return;
      }
      var sourceSheet = source.getSheetByName(name);
      if (!sourceSheet) {
        summary.sheets.push({ name: name, absent: true });
        summary.totals.absent++;
        return;
      }
      var plan = planSheetMigration_(sourceSheet, target.getSheetByName(name), name);
      pendingPlans.push(plan);
      summary.sheets.push({
        name: name,
        inserted: plan.inserted,
        updated: plan.updated,
        skipped: plan.skipped,
        unmappedColumns: plan.unmappedColumns
      });
      summary.totals.inserted += plan.inserted;
      summary.totals.updated += plan.updated;
      summary.totals.skipped += plan.skipped;
    });
    if (applyChanges) {
      pendingPlans.forEach(function (plan) {
        applySheetMigration_(target.getSheetByName(plan.name), plan);
      });
    }
  } finally {
    if (applyChanges) lock.releaseLock();
  }
  if (applyChanges) {
    bumpCache_('members');
    bumpCache_('categories');
    bumpCache_('prices');
    bumpCache_('transactions');
    bumpCache_('dashboard');
  }
  return summary;
}

function openSource_(idOrUrl) {
  var input = String(idOrUrl).trim();
  var match = input.match(/\/d\/([A-Za-z0-9_-]{20,})/);
  var sourceId = match ? match[1] : input;
  var targetId = prop_('SPREADSHEET_ID');
  if (!sourceId || sourceId === targetId) {
    throw new Error('Spreadsheet sumber harus berbeda dari spreadsheet target aplikasi.');
  }
  try {
    return SpreadsheetApp.openById(sourceId);
  } catch (error) {
    throw new Error('Spreadsheet sumber tidak dapat dibuka. Periksa ID dan hak baca akun GAS.');
  }
}

function planSheetMigration_(sourceSheet, targetSheet, name) {
  if (!targetSheet) throw new Error('Sheet target belum tersedia: ' + name + '. Jalankan setupAppEnvironment().');
  var sourceLastRow = sourceSheet.getLastRow();
  var sourceLastColumn = sourceSheet.getLastColumn();
  var targetLastRow = targetSheet.getLastRow();
  if (sourceLastRow < 1 || sourceLastColumn < 1) {
    return { name: name, rows: [], updates: [], inserted: 0, updated: 0, skipped: 0, unmappedColumns: [] };
  }
  if (sourceLastRow - 1 > BATAS_BARIS_DATA || targetLastRow - 1 > BATAS_BARIS_DATA) {
    throw new Error('Migrasi sheet ' + name + ' melebihi batas ' + BATAS_BARIS_DATA + ' baris.');
  }
  if (targetLastRow < 1) throw new Error('Sheet target ' + name + ' belum memiliki header; jalankan setupAppEnvironment().');
  var sourceValues = sourceSheet.getRange(1, 1, sourceLastRow, sourceLastColumn).getValues();
  var sourceHeaders = sourceValues[0].map(function (header) { return String(header || '').trim(); });
  var targetHeaders = SKEMA[name];
  var safeSourceColumn = {};
  sourceHeaders.forEach(function (header, index) {
    var linkedAccount = name === 'Members' && header === 'UserID';
    var consentField = /^(ConsentWA|ConsentEmail|ConsentWAAt|ConsentEmailAt)$/i.test(header);
    if (header && !linkedAccount && !consentField &&
        !/(pin(hash|salt)?|password|credential|secret|token|api[_ -]?key|salt|hash)/i.test(header)) {
      safeSourceColumn[header] = index;
    }
  });
  var mappedColumns = targetHeaders.filter(function (header) {
    return safeSourceColumn[header] !== undefined;
  });
  var unmappedColumns = targetHeaders.filter(function (header) {
    return header !== targetHeaders[0] && safeSourceColumn[header] === undefined;
  });
  var primaryKey = targetHeaders[0];
  if (safeSourceColumn[primaryKey] === undefined) {
    return {
      name: name,
      rows: [],
      updates: [],
      inserted: 0,
      updated: 0,
      skipped: Math.max(0, sourceValues.length - 1),
      unmappedColumns: unmappedColumns.concat([primaryKey + ' (kunci wajib)'])
    };
  }
  var targetValues = targetLastRow > 0
    ? targetSheet.getRange(1, 1, targetLastRow, targetHeaders.length).getValues()
    : [targetHeaders];
  if (targetValues[0].map(String).join('\u001f') !== targetHeaders.join('\u001f')) {
    throw new Error('Header target sheet ' + name + ' tidak cocok; tidak ada perubahan dilakukan.');
  }
  var targetIndex = {};
  for (var rowIndex = 1; rowIndex < targetValues.length; rowIndex++) {
    var targetKey = String(targetValues[rowIndex][0] || '').trim();
    if (targetKey && targetIndex[targetKey] === undefined) targetIndex[targetKey] = rowIndex;
  }
  var seen = {};
  var newRows = [];
  var updates = [];
  var skipped = 0;
  sourceValues.slice(1).forEach(function (sourceRow) {
    if (sourceRow.join('') === '') return;
    var key = String(sourceRow[safeSourceColumn[primaryKey]] || '').trim();
    if (!key || seen[key]) {
      skipped++;
      return;
    }
    seen[key] = true;
    var mappedRow = targetHeaders.map(function (header) {
      var index = safeSourceColumn[header];
      var value = index === undefined ? '' : sourceRow[index];
      if (header === 'Phone' && value !== '' && value !== null) value = normalizePhone_(value);
      if (header === 'Email' && value !== '' && value !== null) value = normalizeEmail_(value);
      return value;
    });
    if (targetIndex[key] === undefined) {
      newRows.push(mappedRow);
      return;
    }
    var existingIndex = targetIndex[key];
    var existingRow = targetValues[existingIndex];
    var changed = false;
    mappedColumns.forEach(function (header) {
      if (header === primaryKey) return;
      var column = targetHeaders.indexOf(header);
      if ((existingRow[column] === '' || existingRow[column] === null) &&
          mappedRow[column] !== '' && mappedRow[column] !== null) {
        existingRow[column] = mappedRow[column];
        changed = true;
      }
    });
    if (changed) updates.push({ rowNumber: existingIndex + 1, values: existingRow });
    else skipped++;
  });
  return {
    name: name,
    rows: newRows,
    updates: updates,
    inserted: newRows.length,
    updated: updates.length,
    skipped: skipped,
    unmappedColumns: unmappedColumns
  };
}

function applySheetMigration_(targetSheet, plan) {
  if (plan.updates.length) {
    plan.updates.sort(function (a, b) { return a.rowNumber - b.rowNumber; });
    var block = [];
    var firstRow = 0;
    var previousRow = 0;
    function flush_() {
      if (block.length) {
        targetSheet.getRange(firstRow, 1, block.length, SKEMA[plan.name].length).setValues(block);
        block = [];
      }
    }
    plan.updates.forEach(function (item) {
      if (block.length && item.rowNumber !== previousRow + 1) flush_();
      if (!block.length) firstRow = item.rowNumber;
      block.push(item.values);
      previousRow = item.rowNumber;
    });
    flush_();
  }
  if (plan.rows.length) {
    var startRow = targetSheet.getLastRow() + 1;
    targetSheet.getRange(startRow, 1, plan.rows.length, SKEMA[plan.name].length).setValues(plan.rows);
  }
}
