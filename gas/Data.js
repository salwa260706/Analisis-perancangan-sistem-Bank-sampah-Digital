function membersList_(session, data) {
  requireRole_(session, ['admin', 'petugas', 'nasabah']);
  var page = pageOptions_(data);
  var search = asText_(data.search, 100, 'Pencarian').toLowerCase();
  var cacheEntry = listCacheEntry_('members', session, {
    search: search,
    limit: page.limit,
    offset: page.offset
  });
  var cached = readListCache_(cacheEntry);
  if (cached !== null) return cached;
  var rows = objects_('Members', BATAS_BARIS_DATA).filter(function (member) {
    if (session.role === 'nasabah' && String(member.MemberID) !== session.memberId) return false;
    if (!search) return true;
    return [member.FullName, member.MemberNo, member.Phone].some(function (value) {
      return String(value || '').toLowerCase().indexOf(search) !== -1;
    });
  });
  rows.sort(function (a, b) { return String(a.FullName).localeCompare(String(b.FullName)); });
  var result = paginate_(rows.map(function (row) { return memberPublic_(row, session, false); }), page);
  writeListCache_(cacheEntry, result);
  return result;
}

function membersGet_(session, data) {
  var memberId = asText_(data.memberId || session.memberId, 100, 'memberId');
  requireMemberAccess_(session, memberId);
  var member = findBy_('Members', 'MemberID', memberId, BATAS_BARIS_DATA);
  if (!member) publicError_('Nasabah tidak ditemukan.');
  var addressRequested = session.role === 'petugas' && toBool_(data.includeAddress);
  if (addressRequested) {
    var reason = asText_(data.reason, 300, 'Alasan akses alamat');
    if (reason.length < 3) publicError_('Alasan akses alamat wajib diisi.');
    audit_(session, 'READ_ADDRESS', 'Members', memberId, reason, {});
  }
  return memberPublic_(member, session, true, addressRequested);
}

function memberPublic_(member, session, includeBalance, includeAddress) {
  var result = {
    id: String(member.MemberID),
    userId: String(member.UserID || ''),
    memberNo: String(member.MemberNo || ''),
    name: String(member.FullName || ''),
    phone: String(member.Phone || ''),
    status: String(member.Status || ''),
    joinedAt: isoOrEmpty_(member.JoinedAt)
  };
  if (includeBalance) result.balance = balanceForMember_(member.MemberID);
  if (session.role === 'admin' || includeAddress || session.role === 'nasabah' &&
      session.memberId === String(member.MemberID)) {
    result.address = String(member.Address || '');
  }
  if (session.role === 'admin' || session.role === 'nasabah' &&
      session.memberId === String(member.MemberID)) {
    result.email = String(member.Email || '');
  }
  return result;
}

function membersCreate_(session, data) {
  requireRole_(session, ['admin']);
  var name = asText_(data.name, 120, 'Nama');
  var phone = normalizePhone_(data.phone);
  var memberNo = asText_(data.memberNo, 50, 'Nomor anggota');
  if ((toBool_(data.consentWA) || toBool_(data.consentEmail)) && !toBool_(data.consentConfirmed)) {
    publicError_('Konfirmasi persetujuan komunikasi harus direkam sebelum disimpan.');
  }
  if (!name || !phone || !memberNo) publicError_('Nama, nomor telepon, dan nomor anggota wajib diisi.');
  if (objects_('Members', BATAS_BARIS_DATA).some(function (row) {
    return String(row.MemberNo).toLowerCase() === memberNo.toLowerCase() ||
      normalizePhone_(row.Phone) === phone;
  })) publicError_('Nomor anggota atau telepon sudah terdaftar.');
  var now = nowIso_();
  var memberId = newId_('MBR');
  var member = {
    MemberID: memberId,
    UserID: asText_(data.userId, 100, 'userId'),
    MemberNo: memberNo,
    FullName: name,
    Phone: phone,
    Address: asText_(data.address, 500, 'Alamat'),
    Email: normalizeEmail_(data.email),
    JoinedAt: data.joinedAt ? validDateIso_(data.joinedAt, 'Tanggal bergabung') : now,
    Status: 'Aktif',
    ConsentWA: toBool_(data.consentWA) ? 'YA' : 'TIDAK',
    ConsentEmail: toBool_(data.consentEmail) ? 'YA' : 'TIDAK',
    ConsentWAAt: toBool_(data.consentWA) ? now : '',
    ConsentEmailAt: toBool_(data.consentEmail) ? now : '',
    CreatedAt: now,
    UpdatedAt: now
  };
  var linkedUser = null;
  if (member.UserID) {
    linkedUser = findBy_('Users', 'UserID', member.UserID, 5000);
    if (!linkedUser || String(linkedUser.Role).toLowerCase() !== 'nasabah' ||
        (linkedUser.MemberID && String(linkedUser.MemberID) !== memberId)) {
      publicError_('Akun pengguna nasabah tidak valid atau sudah tertaut ke profil lain.');
    }
    member.UserID = linkedUser.UserID;
  }
  appendRows_('Members', [toRow_('Members', member)]);
  if (linkedUser) updateFields_('Users', linkedUser._row, { MemberID: memberId, UpdatedAt: now });
  bumpCache_('members');
  bumpCache_('transactions');
  syncCrmMember_(member);
  audit_(session, 'CREATE', 'Members', memberId, '', {});
  bumpCache_('dashboard');
  return memberPublic_(member, session, false, false);
}

function membersUpdate_(session, data) {
  requireRole_(session, ['admin']);
  var member = findBy_('Members', 'MemberID', asText_(data.memberId, 100, 'memberId'), BATAS_BARIS_DATA);
  if (!member) publicError_('Nasabah tidak ditemukan.');
  var reason = asText_(data.reason, 300, 'Alasan perubahan');
  if (reason.length < 3) publicError_('Alasan perubahan wajib diisi.');
  if ((data.consentWA !== undefined && toBool_(data.consentWA) ||
       data.consentEmail !== undefined && toBool_(data.consentEmail)) && !toBool_(data.consentConfirmed)) {
    publicError_('Konfirmasi persetujuan komunikasi harus direkam sebelum disimpan.');
  }
  var patch = { UpdatedAt: nowIso_() };
  if (data.name !== undefined) patch.FullName = asText_(data.name, 120, 'Nama');
  if (data.phone !== undefined) patch.Phone = normalizePhone_(data.phone);
  if (data.email !== undefined) patch.Email = normalizeEmail_(data.email);
  if (data.memberNo !== undefined) patch.MemberNo = asText_(data.memberNo, 50, 'Nomor anggota');
  if (data.address !== undefined) patch.Address = asText_(data.address, 500, 'Alamat');
  if (data.status !== undefined) {
    var status = String(data.status).toLowerCase();
    if (['aktif', 'nonaktif'].indexOf(status) === -1) publicError_('Status nasabah tidak valid.');
    patch.Status = status === 'aktif' ? 'Aktif' : 'Nonaktif';
  }
  if (data.userId !== undefined) {
    var userId = asText_(data.userId, 100, 'userId');
    var linkedUser = userId ? findBy_('Users', 'UserID', userId, 5000) : null;
    if (userId && (!linkedUser || String(linkedUser.Role).toLowerCase() !== 'nasabah' ||
        (linkedUser.MemberID && String(linkedUser.MemberID) !== String(member.MemberID)))) {
      publicError_('Akun pengguna nasabah tidak valid atau sudah tertaut ke profil lain.');
    }
    var oldUser = member.UserID ? findBy_('Users', 'UserID', member.UserID, 5000) : null;
    patch.UserID = userId;
    if (oldUser && String(oldUser.UserID) !== userId && String(oldUser.MemberID) === String(member.MemberID)) {
      updateFields_('Users', oldUser._row, { MemberID: '', UpdatedAt: nowIso_() });
    }
    if (linkedUser) updateFields_('Users', linkedUser._row, { MemberID: member.MemberID, UpdatedAt: nowIso_() });
  }
  if (data.consentWA !== undefined) {
    patch.ConsentWA = toBool_(data.consentWA) ? 'YA' : 'TIDAK';
    patch.ConsentWAAt = toBool_(data.consentWA) ? nowIso_() : '';
  }
  if (data.consentEmail !== undefined) {
    patch.ConsentEmail = toBool_(data.consentEmail) ? 'YA' : 'TIDAK';
    patch.ConsentEmailAt = toBool_(data.consentEmail) ? nowIso_() : '';
  }
  if (patch.Phone && objects_('Members', BATAS_BARIS_DATA).some(function (other) {
    return other._row !== member._row && normalizePhone_(other.Phone) === patch.Phone;
  })) publicError_('Nomor telepon sudah dipakai nasabah lain.');
  if ((patch.FullName !== undefined && !patch.FullName) ||
      (patch.Phone !== undefined && !patch.Phone) ||
      (patch.MemberNo !== undefined && !patch.MemberNo)) publicError_('Nama, telepon, dan nomor anggota tidak boleh kosong.');
  updateFields_('Members', member._row, patch);
  Object.keys(patch).forEach(function (key) { member[key] = patch[key]; });
  bumpCache_('members');
  bumpCache_('transactions');
  syncCrmMember_(member);
  audit_(session, 'UPDATE', 'Members', member.MemberID, reason, { fields: Object.keys(patch) });
  bumpCache_('dashboard');
  return memberPublic_(member, session, false, false);
}

function usersList_(session, data) {
  requireRole_(session, ['admin']);
  var page = pageOptions_(data);
  var search = String(data.search || '').trim().toLowerCase();
  var rows = objects_('Users', 5000).filter(function (user) {
    return !search || [user.FullName, user.Phone, user.Role].some(function (value) {
      return String(value || '').toLowerCase().indexOf(search) !== -1;
    });
  });
  rows.sort(function (a, b) { return String(a.FullName).localeCompare(String(b.FullName)); });
  return paginate_(rows.map(function (user) {
    return {
      id: String(user.UserID),
      name: String(user.FullName || ''),
      phone: String(user.Phone || ''),
      role: String(user.Role || ''),
      status: String(user.Status || ''),
      memberId: String(user.MemberID || '')
    };
  }), page);
}

function usersCreate_(session, data) {
  requireRole_(session, ['admin']);
  var name = asText_(data.name, 120, 'Nama');
  var phone = normalizePhone_(data.phone);
  var pin = String(data.pin || '');
  var role = canonicalRole_(data.role);
  if (!name || !phone || !/^\d{6,12}$/.test(pin)) publicError_('Nama, nomor telepon, dan PIN 6–12 angka wajib diisi.');
  if (objects_('Users', 5000).some(function (user) { return normalizePhone_(user.Phone) === phone; })) {
    publicError_('Nomor telepon sudah digunakan akun lain.');
  }
  var memberId = asText_(data.memberId, 100, 'memberId');
  if (role === 'nasabah' && !memberId) publicError_('Akun nasabah wajib ditautkan ke profil nasabah.');
  if (role !== 'nasabah' && memberId) publicError_('Hanya akun nasabah yang dapat ditautkan ke profil nasabah.');
  var linkedMember = memberId ? findBy_('Members', 'MemberID', memberId, BATAS_BARIS_DATA) : null;
  if (memberId && (!linkedMember || !isActive_(linkedMember.Status))) publicError_('Nasabah tidak ditemukan atau tidak aktif.');
  if (linkedMember && linkedMember.UserID) publicError_('Profil nasabah sudah tertaut ke akun lain.');
  var credentials = editorOnlyPinHash_(pin);
  var now = nowIso_();
  var user = {
    UserID: newId_('USR'),
    FullName: name,
    Phone: phone,
    PINHash: credentials.hash,
    PINSalt: credentials.salt,
    Role: role,
    Status: 'Aktif',
    MemberID: memberId,
    CreatedAt: now,
    UpdatedAt: now
  };
  appendRows_('Users', [toRow_('Users', user)]);
  if (linkedMember) updateFields_('Members', linkedMember._row, { UserID: user.UserID, UpdatedAt: now });
  if (linkedMember) bumpCache_('members');
  audit_(session, 'CREATE', 'Users', user.UserID, '', { role: role });
  return {
    id: user.UserID,
    name: user.FullName,
    phone: user.Phone,
    role: user.Role,
    status: user.Status,
    memberId: user.MemberID
  };
}

function usersUpdate_(session, data) {
  requireRole_(session, ['admin']);
  var user = findBy_('Users', 'UserID', asText_(data.userId, 100, 'userId'), 5000);
  if (!user) publicError_('Akun pengguna tidak ditemukan.');
  var reason = asText_(data.reason, 300, 'Alasan perubahan');
  if (reason.length < 3) publicError_('Alasan perubahan wajib diisi.');
  var patch = { UpdatedAt: nowIso_() };
  if (data.name !== undefined) patch.FullName = asText_(data.name, 120, 'Nama');
  if (data.phone !== undefined) patch.Phone = normalizePhone_(data.phone);
  if (data.role !== undefined) patch.Role = canonicalRole_(data.role);
  if (data.memberId !== undefined) {
    patch.MemberID = asText_(data.memberId, 100, 'memberId');
    if (patch.MemberID && !findBy_('Members', 'MemberID', patch.MemberID, BATAS_BARIS_DATA)) publicError_('Nasabah tidak ditemukan.');
  }
  if (data.status !== undefined) {
    var status = String(data.status).toLowerCase();
    if (['aktif', 'nonaktif'].indexOf(status) === -1) publicError_('Status akun tidak valid.');
    patch.Status = status === 'aktif' ? 'Aktif' : 'Nonaktif';
  }
  if (data.pin !== undefined && String(data.pin)) {
    var credentials = editorOnlyPinHash_(data.pin);
    patch.PINHash = credentials.hash;
    patch.PINSalt = credentials.salt;
    patch.SessionRevokedAt = nowIso_();
  }
  if (patch.Phone && objects_('Users', 5000).some(function (other) {
    return other._row !== user._row && normalizePhone_(other.Phone) === patch.Phone;
  })) publicError_('Nomor telepon sudah digunakan akun lain.');
  if (patch.Phone !== undefined && !patch.Phone) publicError_('Nomor telepon akun tidak boleh kosong.');
  var nextRole = String(patch.Role === undefined ? user.Role : patch.Role).toLowerCase();
  var nextStatus = String(patch.Status === undefined ? user.Status : patch.Status).toLowerCase();
  var oldMemberId = String(user.MemberID || '');
  var newMemberId = String(patch.MemberID === undefined ? user.MemberID || '' : patch.MemberID);
  if (nextRole === 'nasabah' && !newMemberId) publicError_('Akun nasabah wajib ditautkan ke profil nasabah.');
  if (nextRole !== 'nasabah' && newMemberId) {
    if (patch.MemberID) publicError_('Hanya akun nasabah yang dapat ditautkan ke profil nasabah.');
    patch.MemberID = '';
    newMemberId = '';
  }
  if (String(user.Role).toLowerCase() === 'admin' && isActive_(user.Status) &&
      (nextRole !== 'admin' || nextStatus !== 'aktif')) {
    var anotherAdmin = objects_('Users', 5000).some(function (other) {
      return String(other.UserID) !== String(user.UserID) &&
        String(other.Role).toLowerCase() === 'admin' && isActive_(other.Status);
    });
    if (!anotherAdmin) publicError_('Admin aktif terakhir tidak dapat dinonaktifkan atau diturunkan perannya.');
  }
  if (newMemberId && newMemberId !== oldMemberId) {
    var newMember = findBy_('Members', 'MemberID', newMemberId, BATAS_BARIS_DATA);
    if (newMember.UserID && String(newMember.UserID) !== String(user.UserID)) publicError_('Profil nasabah sudah tertaut ke akun lain.');
  }
  updateFields_('Users', user._row, patch);
  if (oldMemberId && oldMemberId !== newMemberId) {
    var oldMember = findBy_('Members', 'MemberID', oldMemberId, BATAS_BARIS_DATA);
    if (oldMember && String(oldMember.UserID) === String(user.UserID)) {
      updateFields_('Members', oldMember._row, { UserID: '', UpdatedAt: nowIso_() });
    }
  }
  if (newMemberId && newMemberId !== oldMemberId) {
    var linkedMember = findBy_('Members', 'MemberID', newMemberId, BATAS_BARIS_DATA);
    if (linkedMember) updateFields_('Members', linkedMember._row, { UserID: user.UserID, UpdatedAt: nowIso_() });
  }
  if (oldMemberId !== newMemberId) bumpCache_('members');
  audit_(session, 'UPDATE', 'Users', user.UserID, reason, { fields: Object.keys(patch).filter(function (key) {
    return key !== 'PINHash' && key !== 'PINSalt';
  }) });
  return {
    id: String(user.UserID),
    name: String(patch.FullName === undefined ? user.FullName : patch.FullName),
    phone: String(patch.Phone === undefined ? user.Phone : patch.Phone),
    role: String(patch.Role === undefined ? user.Role : patch.Role),
    status: String(patch.Status === undefined ? user.Status : patch.Status),
    memberId: String(patch.MemberID === undefined ? user.MemberID || '' : patch.MemberID)
  };
}

function categoriesList_(session, data) {
  requireRole_(session, ['admin', 'petugas', 'nasabah']);
  if (session.role === 'admin' && toBool_(data && data.includeInactive)) {
    return objects_('Categories', 5000).map(function (row) {
      return {
        id: String(row.CategoryID),
        name: String(row.Name),
        unit: String(row.Unit || 'kg'),
        active: isActive_(row.Active)
      };
    });
  }
  return getActiveCategories_();
}

function categoryCreate_(session, data) {
  requireRole_(session, ['admin']);
  var name = asText_(data.name, 100, 'Nama kategori');
  var unit = asText_(data.unit || 'kg', 20, 'Satuan');
  if (!name) publicError_('Nama kategori wajib diisi.');
  if (objects_('Categories', 5000).some(function (row) {
    return String(row.Name).toLowerCase() === name.toLowerCase();
  })) publicError_('Kategori dengan nama tersebut sudah ada.');
  var now = nowIso_();
  var category = { CategoryID: newId_('CAT'), Name: name, Unit: unit, Active: 'YA', CreatedAt: now, UpdatedAt: now };
  appendRows_('Categories', [toRow_('Categories', category)]);
  bumpCache_('categories');
  audit_(session, 'CREATE', 'Categories', category.CategoryID, '', {});
  return { id: category.CategoryID, name: name, unit: unit };
}

function categoryUpdate_(session, data) {
  requireRole_(session, ['admin']);
  var category = findBy_('Categories', 'CategoryID', asText_(data.categoryId, 100, 'categoryId'), 5000);
  if (!category) publicError_('Kategori tidak ditemukan.');
  var reason = asText_(data.reason, 300, 'Alasan perubahan');
  if (reason.length < 3) publicError_('Alasan perubahan wajib diisi.');
  var patch = { UpdatedAt: nowIso_() };
  if (data.name !== undefined) patch.Name = asText_(data.name, 100, 'Nama kategori');
  if (data.unit !== undefined) patch.Unit = asText_(data.unit, 20, 'Satuan');
  if (data.active !== undefined) patch.Active = toBool_(data.active) ? 'YA' : 'TIDAK';
  updateFields_('Categories', category._row, patch);
  bumpCache_('categories');
  audit_(session, 'UPDATE', 'Categories', category.CategoryID, reason, { fields: Object.keys(patch) });
  return { id: category.CategoryID, name: patch.Name || category.Name, unit: patch.Unit || category.Unit, active: patch.Active || category.Active };
}

function pricesList_(session, data) {
  requireRole_(session, ['admin', 'petugas', 'nasabah']);
  var filterCategory = asText_(data.categoryId, 100, 'categoryId');
  var page = pageOptions_(data);
  var cacheEntry = listCacheEntry_('prices', session, {
    categoryId: filterCategory,
    limit: page.limit,
    offset: page.offset
  });
  var cached = readListCache_(cacheEntry);
  if (cached !== null) return cached;
  var rows = objects_('Prices', 5000).filter(function (price) {
    return !filterCategory || String(price.CategoryID) === filterCategory;
  }).sort(function (a, b) {
    return new Date(b.EffectiveFrom).getTime() - new Date(a.EffectiveFrom).getTime();
  });
  var result = paginate_(rows.map(function (row) {
    return {
      id: String(row.PriceID),
      categoryId: String(row.CategoryID),
      pricePerUnit: Number(row.PricePerUnit),
      effectiveFrom: isoOrEmpty_(row.EffectiveFrom),
      status: String(row.Status || '')
    };
  }), page);
  writeListCache_(cacheEntry, result);
  return result;
}

function priceCreate_(session, data) {
  requireRole_(session, ['admin']);
  var categoryId = asText_(data.categoryId, 100, 'categoryId');
  var category = findBy_('Categories', 'CategoryID', categoryId, 5000);
  if (!category || !isActive_(category.Active)) publicError_('Kategori aktif tidak ditemukan.');
  var priceValue = asPositiveNumber_(data.pricePerUnit, 'Harga');
  var effective = validDateIso_(data.effectiveFrom || nowIso_(), 'Tanggal mulai berlaku');
  var now = nowIso_();
  var price = {
    PriceID: newId_('PRC'),
    CategoryID: categoryId,
    PricePerUnit: priceValue,
    EffectiveFrom: effective,
    Status: 'Aktif',
    CreatedAt: now,
    UpdatedAt: now
  };
  appendRows_('Prices', [toRow_('Prices', price)]);
  bumpCache_('prices');
  audit_(session, 'CREATE', 'Prices', price.PriceID, '', { categoryId: categoryId, pricePerUnit: priceValue });
  return { id: price.PriceID, categoryId: categoryId, pricePerUnit: priceValue, effectiveFrom: effective };
}

function depositCreate_(session, data) {
  requireRole_(session, ['admin', 'petugas']);
  var memberId = asText_(data.memberId, 100, 'memberId');
  var details = data.details;
  if (!memberId || !Array.isArray(details) || !details.length || details.length > 30) {
    publicError_('Nasabah dan 1–30 rincian kategori wajib diisi.');
  }
  var idempotencyKey = asText_(data.idempotencyKey, 100, 'idempotencyKey');
  return lockRun_(function () {
    var duplicate = uniqueIdempotency_('Deposits', idempotencyKey);
    if (duplicate) return { id: String(duplicate.DepositID), status: String(duplicate.Status), duplicate: true };
    memberById_(memberId);
    var currentPrices = getCurrentPrices_();
    var prices = {};
    currentPrices.forEach(function (price) { prices[price.categoryId] = price.pricePerUnit; });
    var categoryIds = {};
    getActiveCategories_().forEach(function (category) { categoryIds[category.id] = true; });
    var depositId = newId_('DEP');
    var detailRows = [];
    var scansToConsume = [];
    var totalWeight = 0;
    var totalValue = 0;
    details.forEach(function (item) {
      var categoryId = asText_(item.categoryId, 100, 'categoryId');
      var weight = asPositiveNumber_(item.weight, 'Berat');
      if (!categoryIds[categoryId] || prices[categoryId] === undefined) {
        publicError_('Kategori tidak aktif atau belum memiliki harga berlaku.');
      }
      var detailId = newId_('DET');
      if (item.scanId) {
        var scan = findBy_('Scans', 'ScanID', asText_(item.scanId, 100, 'scanId'), BATAS_BARIS_DATA);
        if (!scan || String(scan.Status) !== 'Dikonfirmasi' || String(scan.DepositID || '') ||
            String(scan.ConfirmedCategoryID) !== categoryId) {
          publicError_('Kategori hasil scan harus dikonfirmasi petugas sebelum setoran disimpan.');
        }
        scansToConsume.push({ scan: scan, detailId: detailId });
      }
      var unitPrice = Number(prices[categoryId]);
      var value = Math.round(weight * unitPrice * 100) / 100;
      totalWeight += weight;
      totalValue += value;
      detailRows.push(toRow_('DepositDetails', {
        DetailID: detailId,
        DepositID: depositId,
        CategoryID: categoryId,
        Weight: weight,
        UnitPrice: unitPrice,
        Value: value
      }));
    });
    var location = locationRecord_(data.location, depositId);
    var now = nowIso_();
    var deposit = {
      DepositID: depositId,
      MemberID: memberId,
      CreatedAt: now,
      StaffUserID: session.userId,
      Status: 'Menunggu',
      Note: asText_(data.note, 500, 'Catatan'),
      IdempotencyKey: idempotencyKey,
      TotalValue: Math.round(totalValue * 100) / 100,
      TotalWeight: Math.round(totalWeight * 1000) / 1000
    };
    appendRows_('DepositDetails', detailRows);
    if (location) appendRows_('DepositLocations', [toRow_('DepositLocations', location)]);
    appendRows_('Deposits', [toRow_('Deposits', deposit)]);
    scansToConsume.forEach(function (item) {
      updateFields_('Scans', item.scan._row, {
        DepositID: depositId,
        DetailID: item.detailId,
        Status: 'Digunakan'
      });
    });
    bumpCache_('dashboard');
    bumpCache_('transactions');
    audit_(session, 'CREATE', 'Deposits', depositId, '', { memberId: memberId, totalValue: deposit.TotalValue });
    return {
      id: depositId,
      status: deposit.Status,
      totalValue: deposit.TotalValue,
      totalWeight: deposit.TotalWeight,
      detailCount: detailRows.length
    };
  });
}

function locationRecord_(location, depositId) {
  if (!location) return null;
  var type = String(location.type || '').toLowerCase();
  if (['bank_sampah', 'alamat_nasabah', 'lainnya'].indexOf(type) === -1) publicError_('Jenis lokasi setoran tidak valid.');
  var consent = toBool_(location.consentLocation);
  var latitude = '';
  var longitude = '';
  var accuracy = '';
  var locationAt = '';
  if (consent && location.latitude !== undefined && location.longitude !== undefined) {
    latitude = Number(location.latitude);
    longitude = Number(location.longitude);
    if (!isFinite(latitude) || latitude < -90 || latitude > 90 || !isFinite(longitude) || longitude < -180 || longitude > 180) {
      publicError_('Koordinat lokasi tidak valid.');
    }
    if (location.accuracy !== undefined) {
      accuracy = Number(location.accuracy);
      if (!isFinite(accuracy) || accuracy < 0 || accuracy > 100000) publicError_('Akurasi GPS tidak valid.');
    }
    locationAt = location.timestamp ? validDateIso_(location.timestamp, 'Waktu lokasi') : nowIso_();
  }
  return {
    LocationID: newId_('LOC'),
    DepositID: depositId,
    LocationType: type,
    Name: asText_(location.name, 100, 'Nama lokasi'),
    Address: asText_(location.address, 500, 'Alamat setoran'),
    Latitude: latitude,
    Longitude: longitude,
    Accuracy: accuracy,
    LocationAt: locationAt,
    Consent: consent ? 'YA' : 'TIDAK',
    CreatedAt: nowIso_()
  };
}

function depositReview_(session, data) {
  requireRole_(session, ['admin', 'petugas']);
  var depositId = asText_(data.depositId, 100, 'depositId');
  var decision = String(data.decision || '').toLowerCase();
  if (['approve', 'reject'].indexOf(decision) === -1) publicError_('Keputusan harus approve atau reject.');
  var reason = asText_(data.reason, 300, 'Alasan');
  if (decision === 'reject' && reason.length < 3) publicError_('Alasan penolakan wajib diisi.');
  var reviewed = lockRun_(function () {
    var deposit = findBy_('Deposits', 'DepositID', depositId, BATAS_BARIS_DATA);
    if (!deposit) publicError_('Setoran tidak ditemukan.');
    if (String(deposit.Status).toLowerCase() !== 'menunggu') publicError_('Setoran sudah ditinjau.');
    var status = decision === 'approve' ? 'Disetujui' : 'Ditolak';
    updateFields_('Deposits', deposit._row, { Status: status, ReviewedBy: session.userId, ReviewedAt: nowIso_(), Note: reason || deposit.Note });
    bumpCache_('dashboard');
    bumpCache_('transactions');
    audit_(session, decision.toUpperCase(), 'Deposits', depositId, reason, { previousStatus: deposit.Status, status: status });
    return { id: depositId, status: status };
  });
  if (decision === 'approve') {
    try {
      var approvedDeposit = findBy_('Deposits', 'DepositID', depositId, BATAS_BARIS_DATA);
      if (approvedDeposit) {
        enqueueMemberEvent_(
          approvedDeposit.MemberID,
          'DEPOSIT_APPROVED',
          'Setoran disetujui',
          'Setoran Anda senilai Rp ' + (Number(approvedDeposit.TotalValue) || 0).toLocaleString('id-ID') + ' telah disetujui.',
          depositId
        );
      }
    } catch (error) {
      recordNotificationQueueFailure_('DEPOSIT_APPROVED');
    }
  }
  return reviewed;
}

function withdrawalCreate_(session, data) {
  var memberId;
  if (session.role === 'nasabah') {
    requireMemberLinked_(session);
    if (data.memberId !== undefined && String(data.memberId) !== session.memberId) {
      publicError_('Nasabah hanya dapat mengajukan penarikan untuk tabungannya sendiri.');
    }
    memberId = session.memberId;
  } else {
    requireRole_(session, ['admin', 'petugas']);
    memberId = asText_(data.memberId, 100, 'memberId');
  }
  var amount = asPositiveNumber_(data.amount, 'Jumlah penarikan');
  var key = asText_(data.idempotencyKey, 100, 'idempotencyKey');
  return lockRun_(function () {
    var duplicate = uniqueIdempotency_('Withdrawals', key);
    if (duplicate) return { id: String(duplicate.WithdrawalID), status: String(duplicate.Status), duplicate: true };
    memberById_(memberId);
    var balance = balanceForMember_(memberId);
    if (amount > balance) publicError_('Saldo tersedia tidak mencukupi.');
    var now = nowIso_();
    var withdrawal = {
      WithdrawalID: newId_('WDR'),
      MemberID: memberId,
      CreatedAt: now,
      StaffUserID: session.userId,
      Status: 'Menunggu',
      Note: asText_(data.note, 500, 'Catatan'),
      IdempotencyKey: key,
      Amount: Math.round(amount * 100) / 100
    };
    appendRows_('Withdrawals', [toRow_('Withdrawals', withdrawal)]);
    bumpCache_('dashboard');
    bumpCache_('transactions');
    audit_(session, 'CREATE', 'Withdrawals', withdrawal.WithdrawalID, '', { memberId: memberId, amount: withdrawal.Amount });
    return { id: withdrawal.WithdrawalID, status: withdrawal.Status, amount: withdrawal.Amount, balanceAvailable: balance };
  });
}

function withdrawalReview_(session, data) {
  requireRole_(session, ['admin', 'petugas']);
  var withdrawalId = asText_(data.withdrawalId, 100, 'withdrawalId');
  var decision = String(data.decision || '').toLowerCase();
  if (['approve', 'reject'].indexOf(decision) === -1) publicError_('Keputusan harus approve atau reject.');
  var reason = asText_(data.reason, 300, 'Alasan');
  if (decision === 'reject' && reason.length < 3) publicError_('Alasan penolakan wajib diisi.');
  var reviewed = lockRun_(function () {
    var withdrawal = findBy_('Withdrawals', 'WithdrawalID', withdrawalId, BATAS_BARIS_DATA);
    if (!withdrawal) publicError_('Penarikan tidak ditemukan.');
    if (String(withdrawal.Status).toLowerCase() !== 'menunggu') publicError_('Penarikan sudah ditinjau.');
    if (decision === 'approve' && Number(withdrawal.Amount) > balanceForMember_(withdrawal.MemberID)) {
      publicError_('Saldo berubah dan tidak lagi mencukupi untuk penarikan ini.');
    }
    var status = decision === 'approve' ? 'Disetujui' : 'Ditolak';
    updateFields_('Withdrawals', withdrawal._row, {
      Status: status,
      ReviewedBy: session.userId,
      ReviewedAt: nowIso_(),
      Note: reason || withdrawal.Note
    });
    bumpCache_('dashboard');
    bumpCache_('transactions');
    audit_(session, decision.toUpperCase(), 'Withdrawals', withdrawalId, reason, { previousStatus: withdrawal.Status, status: status });
    return { id: withdrawalId, status: status };
  });
  if (decision === 'approve') {
    try {
      var approvedWithdrawal = findBy_('Withdrawals', 'WithdrawalID', withdrawalId, BATAS_BARIS_DATA);
      if (approvedWithdrawal) {
        enqueueMemberEvent_(
          approvedWithdrawal.MemberID,
          'WITHDRAWAL_APPROVED',
          'Penarikan disetujui',
          'Penarikan tabungan Anda senilai Rp ' + (Number(approvedWithdrawal.Amount) || 0).toLocaleString('id-ID') + ' telah disetujui.',
          withdrawalId
        );
      }
    } catch (error) {
      recordNotificationQueueFailure_('WITHDRAWAL_APPROVED');
    }
  }
  return reviewed;
}

function depositsList_(session, data) {
  requireMemberLinked_(session);
  var page = pageOptions_(data);
  var rows = objects_('Deposits', BATAS_BARIS_DATA).filter(function (row) {
    return session.role !== 'nasabah' || String(row.MemberID) === session.memberId;
  }).sort(function (a, b) { return new Date(b.CreatedAt).getTime() - new Date(a.CreatedAt).getTime(); });
  return paginate_(rows.map(function (row) {
    return {
      id: String(row.DepositID),
      memberId: String(row.MemberID),
      createdAt: isoOrEmpty_(row.CreatedAt),
      status: String(row.Status),
      totalValue: Number(row.TotalValue) || 0,
      totalWeight: Number(row.TotalWeight) || 0,
      note: String(row.Note || '')
    };
  }), page);
}

function withdrawalsList_(session, data) {
  requireMemberLinked_(session);
  var page = pageOptions_(data);
  var rows = objects_('Withdrawals', BATAS_BARIS_DATA).filter(function (row) {
    return session.role !== 'nasabah' || String(row.MemberID) === session.memberId;
  }).sort(function (a, b) { return new Date(b.CreatedAt).getTime() - new Date(a.CreatedAt).getTime(); });
  return paginate_(rows.map(function (row) {
    return {
      id: String(row.WithdrawalID),
      memberId: String(row.MemberID),
      createdAt: isoOrEmpty_(row.CreatedAt),
      status: String(row.Status),
      amount: Number(row.Amount) || 0,
      note: String(row.Note || '')
    };
  }), page);
}

function transactionsList_(session, data) {
  requireMemberLinked_(session);
  var range = data.from || data.to ? rangeFilter_(data) : null;
  var page = pageOptions_(data);
  var memberFilter = asText_(data.memberId, 100, 'memberId');
  if (session.role === 'nasabah') memberFilter = session.memberId;
  var statusFilter = asText_(data.status, 50, 'status').toLowerCase();
  var categoryFilter = asText_(data.categoryId, 100, 'categoryId');
  var cacheEntry = listCacheEntry_('transactions', session, {
    from: range ? range.from.toISOString() : '',
    to: range ? range.to.toISOString() : '',
    memberId: memberFilter,
    status: statusFilter,
    categoryId: categoryFilter,
    limit: page.limit,
    offset: page.offset
  });
  var cached = readListCache_(cacheEntry);
  if (cached !== null) return cached;
  var all = transactionObjects_(session, range, memberFilter, statusFilter, categoryFilter);
  var result = paginate_(all, page);
  writeListCache_(cacheEntry, result);
  return result;
}

function transactionObjects_(session, range, memberFilter, statusFilter, categoryFilter) {
  var detailsByDeposit = {};
  objects_('DepositDetails', BATAS_BARIS_DATA).forEach(function (detail) {
    if (!detailsByDeposit[detail.DepositID]) detailsByDeposit[detail.DepositID] = [];
    detailsByDeposit[detail.DepositID].push(detail);
  });
  var locations = {};
  objects_('DepositLocations', BATAS_BARIS_DATA).forEach(function (location) { locations[location.DepositID] = location; });
  var members = {};
  objects_('Members', BATAS_BARIS_DATA).forEach(function (member) { members[member.MemberID] = member.FullName; });
  var transactions = [];
  objects_('Deposits', BATAS_BARIS_DATA).forEach(function (deposit) {
    if (memberFilter && String(deposit.MemberID) !== memberFilter) return;
    if (range && !dateInRange_(deposit.CreatedAt, range)) return;
    if (statusFilter && String(deposit.Status).toLowerCase() !== statusFilter) return;
    var details = detailsByDeposit[deposit.DepositID] || [];
    if (categoryFilter && !details.some(function (detail) { return String(detail.CategoryID) === categoryFilter; })) return;
    var result = {
      id: String(deposit.DepositID),
      type: 'setoran',
      memberId: String(deposit.MemberID),
      memberName: String(members[deposit.MemberID] || ''),
      date: isoOrEmpty_(deposit.CreatedAt),
      status: String(deposit.Status),
      value: Number(deposit.TotalValue) || 0,
      weight: Number(deposit.TotalWeight) || 0,
      details: details.map(function (detail) {
        return {
          categoryId: String(detail.CategoryID),
          weight: Number(detail.Weight) || 0,
          unitPrice: Number(detail.UnitPrice) || 0,
          value: Number(detail.Value) || 0
        };
      })
    };
    var location = locations[deposit.DepositID];
    var canViewLocation = session.role === 'admin' ||
      (session.role === 'petugas' && String(deposit.StaffUserID) === session.userId) ||
      (session.role === 'nasabah' && session.memberId === String(deposit.MemberID));
    if (location && canViewLocation) {
      result.location = {
        type: String(location.LocationType || ''),
        name: String(location.Name || ''),
        address: String(location.Address || ''),
        latitude: location.Consent === 'YA' ? location.Latitude : '',
        longitude: location.Consent === 'YA' ? location.Longitude : '',
        accuracy: location.Consent === 'YA' ? location.Accuracy : '',
        consent: String(location.Consent || 'TIDAK')
      };
    }
    transactions.push(result);
  });
  objects_('Withdrawals', BATAS_BARIS_DATA).forEach(function (withdrawal) {
    if (memberFilter && String(withdrawal.MemberID) !== memberFilter) return;
    if (range && !dateInRange_(withdrawal.CreatedAt, range)) return;
    if (statusFilter && String(withdrawal.Status).toLowerCase() !== statusFilter) return;
    if (categoryFilter) return;
    transactions.push({
      id: String(withdrawal.WithdrawalID),
      type: 'penarikan',
      memberId: String(withdrawal.MemberID),
      memberName: String(members[withdrawal.MemberID] || ''),
      date: isoOrEmpty_(withdrawal.CreatedAt),
      status: String(withdrawal.Status),
      value: Number(withdrawal.Amount) || 0,
      weight: 0,
      details: []
    });
  });
  transactions.sort(function (a, b) { return new Date(b.date).getTime() - new Date(a.date).getTime(); });
  return transactions;
}

function dashboardSummary_(session, data) {
  requireRole_(session, ['admin', 'petugas', 'nasabah']);
  requireMemberLinked_(session);
  var range = rangeFilter_(data);
  var version = CacheService.getScriptCache().get('ver_dashboard') || '0';
  var key = 'dashboard_' + session.role + '_' + (session.memberId || 'all') + '_' + version + '_' +
    range.from.getTime() + '_' + range.to.getTime();
  var cached = CacheService.getScriptCache().get(key);
  if (cached) {
    _CACHE_HIT = true;
    return JSON.parse(cached);
  }
  var transactions = transactionObjects_(
    session,
    range,
    session.role === 'nasabah' ? session.memberId : '',
    '',
    ''
  );
  var deposits = transactions.filter(function (row) { return row.type === 'setoran' && row.status.toLowerCase() === 'disetujui'; });
  var withdrawals = transactions.filter(function (row) { return row.type === 'penarikan' && row.status.toLowerCase() === 'disetujui'; });
  var totalDeposit = deposits.reduce(function (sum, row) { return sum + row.value; }, 0);
  var totalWeight = deposits.reduce(function (sum, row) { return sum + row.weight; }, 0);
  var totalWithdrawal = withdrawals.reduce(function (sum, row) { return sum + row.value; }, 0);
  var breakdown = {};
  deposits.forEach(function (deposit) {
    deposit.details.forEach(function (detail) {
      breakdown[detail.categoryId] = (breakdown[detail.categoryId] || 0) + detail.weight;
    });
  });
  var result = {
    balance: session.role === 'nasabah' ? balanceForMember_(session.memberId) : allMembersBalance_(),
    depositValue: Math.round(totalDeposit * 100) / 100,
    depositWeight: Math.round(totalWeight * 1000) / 1000,
    withdrawalValue: Math.round(totalWithdrawal * 100) / 100,
    withdrawalCount: withdrawals.length,
    categoryWeight: Object.keys(breakdown).map(function (categoryId) {
      return { categoryId: categoryId, weight: Math.round(breakdown[categoryId] * 1000) / 1000 };
    }),
    recent: transactions.slice(0, 10)
  };
  CacheService.getScriptCache().put(key, JSON.stringify(result), 60);
  return result;
}

function allMembersBalance_() {
  var deposits = objects_('Deposits', BATAS_BARIS_DATA);
  var withdrawals = objects_('Withdrawals', BATAS_BARIS_DATA);
  var total = 0;
  deposits.forEach(function (row) {
    if (String(row.Status).toLowerCase() === 'disetujui') total += Number(row.TotalValue) || 0;
  });
  withdrawals.forEach(function (row) {
    if (String(row.Status).toLowerCase() === 'disetujui') total -= Number(row.Amount) || 0;
  });
  return Math.round(total * 100) / 100;
}

function reportSummary_(session, data) {
  requireRole_(session, ['admin', 'petugas', 'nasabah']);
  requireMemberLinked_(session);
  var range = rangeFilter_(data);
  var memberId = session.role === 'nasabah' ? session.memberId : asText_(data.memberId, 100, 'memberId');
  var transactions = transactionObjects_(session, range, memberId, '', '');
  var approvedDeposits = transactions.filter(function (row) {
    return row.type === 'setoran' && row.status.toLowerCase() === 'disetujui';
  });
  var approvedWithdrawals = transactions.filter(function (row) {
    return row.type === 'penarikan' && row.status.toLowerCase() === 'disetujui';
  });
  var byCategory = {};
  var byMonth = {};
  approvedDeposits.forEach(function (deposit) {
    var month = deposit.date.slice(0, 7);
    if (!byMonth[month]) byMonth[month] = { month: month, value: 0, weight: 0 };
    byMonth[month].value += deposit.value;
    byMonth[month].weight += deposit.weight;
    deposit.details.forEach(function (detail) {
      byCategory[detail.categoryId] = (byCategory[detail.categoryId] || 0) + detail.weight;
    });
  });
  return {
    from: range.from.toISOString(),
    to: range.to.toISOString(),
    depositValue: approvedDeposits.reduce(function (sum, row) { return sum + row.value; }, 0),
    depositWeight: approvedDeposits.reduce(function (sum, row) { return sum + row.weight; }, 0),
    withdrawalValue: approvedWithdrawals.reduce(function (sum, row) { return sum + row.value; }, 0),
    categoryWeight: Object.keys(byCategory).map(function (categoryId) {
      return { categoryId: categoryId, weight: byCategory[categoryId] };
    }),
    monthlyTrend: Object.keys(byMonth).sort().map(function (month) { return byMonth[month]; })
  };
}

function reportTransactions_(session, data) {
  requireRole_(session, ['admin', 'petugas', 'nasabah']);
  return transactionsList_(session, data);
}

function pageOptions_(data) {
  var limit = Math.floor(Number(data.limit) || 20);
  var offset = Math.floor(Number(data.offset) || 0);
  if (!isFinite(limit) || limit < 1) limit = 20;
  if (limit > 100) limit = 100;
  if (!isFinite(offset) || offset < 0 || offset > BATAS_BARIS_DATA) {
    publicError_('offset harus berada pada rentang 0–' + BATAS_BARIS_DATA + '.');
  }
  return { limit: limit, offset: offset };
}

function paginate_(items, page) {
  return {
    items: items.slice(page.offset, page.offset + page.limit),
    page: {
      limit: page.limit,
      offset: page.offset,
      total: items.length,
      nextOffset: page.offset + page.limit < items.length ? page.offset + page.limit : null
    }
  };
}

function validDateIso_(value, label) {
  var date = new Date(value);
  if (isNaN(date.getTime())) publicError_((label || 'Tanggal') + ' tidak valid.');
  return date.toISOString();
}

function isoOrEmpty_(value) {
  var date = value instanceof Date ? value : new Date(value);
  return isNaN(date.getTime()) ? '' : date.toISOString();
}
