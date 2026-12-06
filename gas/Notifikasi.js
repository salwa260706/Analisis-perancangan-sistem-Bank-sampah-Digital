function crmContactsList_(session, data) {
  requireRole_(session, ['admin']);
  var page = pageOptions_(data);
  var search = String(data.search || '').trim().toLowerCase();
  var segment = String(data.segment || '').trim().toLowerCase();
  var rows = objects_('CRMContacts', BATAS_BARIS_DATA).filter(function (contact) {
    if (segment && String(contact.Segment).toLowerCase() !== segment) return false;
    if (!search) return true;
    return [contact.Name, contact.Email, contact.Phone, contact.Tags].some(function (value) {
      return String(value || '').toLowerCase().indexOf(search) !== -1;
    });
  }).sort(function (a, b) { return String(a.Name).localeCompare(String(b.Name)); });
  return paginate_(rows.map(function (contact) { return contactPublic_(contact); }), page);
}

function contactPublic_(contact) {
  return {
    id: String(contact.ContactID),
    name: String(contact.Name || ''),
    email: String(contact.Email || ''),
    phone: String(contact.Phone || ''),
    segment: String(contact.Segment || ''),
    source: String(contact.Source || ''),
    refId: String(contact.RefID || ''),
    tags: String(contact.Tags || ''),
    optOut: String(contact.OptOut || 'TIDAK') === 'YA',
    consentWA: String(contact.ConsentWA || 'TIDAK') === 'YA',
    consentEmail: String(contact.ConsentEmail || 'TIDAK') === 'YA',
    notes: String(contact.Notes || '')
  };
}

function crmContactCreate_(session, data) {
  requireRole_(session, ['admin']);
  var name = asText_(data.name, 120, 'Nama kontak');
  var phone = normalizePhone_(data.phone);
  var email = normalizeEmail_(data.email);
  if ((toBool_(data.consentWA) || toBool_(data.consentEmail)) && !toBool_(data.consentConfirmed)) {
    publicError_('Konfirmasi persetujuan komunikasi harus direkam sebelum disimpan.');
  }
  if (!name || (!phone && !email)) publicError_('Nama serta nomor telepon atau email wajib diisi.');
  var now = nowIso_();
  var contact = {
    ContactID: newId_('CRM'),
    Name: name,
    Email: email,
    Phone: phone,
    Segment: asText_(data.segment || 'Umum', 80, 'Segmen'),
    Source: asText_(data.source || 'Manual', 80, 'Sumber'),
    RefID: asText_(data.refId, 100, 'refId'),
    Tags: asText_(data.tags, 500, 'Tag'),
    WAStatus: '',
    LastWAValidation: '',
    EmailValid: email ? 'YA' : 'TIDAK',
    OptOut: toBool_(data.optOut) ? 'YA' : 'TIDAK',
    ConsentWA: toBool_(data.consentWA) ? 'YA' : 'TIDAK',
    ConsentEmail: toBool_(data.consentEmail) ? 'YA' : 'TIDAK',
    ConsentWAAt: toBool_(data.consentWA) ? now : '',
    ConsentEmailAt: toBool_(data.consentEmail) ? now : '',
    Notes: asText_(data.notes, 1000, 'Catatan'),
    MessagesSent: 0,
    CreatedAt: now,
    UpdatedAt: now
  };
  appendRows_('CRMContacts', [toRow_('CRMContacts', contact)]);
  audit_(session, 'CREATE', 'CRMContacts', contact.ContactID, '', {});
  return contactPublic_(contact);
}

function crmContactUpdate_(session, data) {
  requireRole_(session, ['admin']);
  var contact = findBy_('CRMContacts', 'ContactID', asText_(data.contactId, 100, 'contactId'), BATAS_BARIS_DATA);
  if (!contact) publicError_('Kontak CRM tidak ditemukan.');
  var reason = asText_(data.reason, 300, 'Alasan perubahan');
  if (reason.length < 3) publicError_('Alasan perubahan wajib diisi.');
  if ((data.consentWA !== undefined && toBool_(data.consentWA) ||
       data.consentEmail !== undefined && toBool_(data.consentEmail)) && !toBool_(data.consentConfirmed)) {
    publicError_('Konfirmasi persetujuan komunikasi harus direkam sebelum disimpan.');
  }
  var patch = { UpdatedAt: nowIso_() };
  if (data.name !== undefined) patch.Name = asText_(data.name, 120, 'Nama kontak');
  if (data.email !== undefined) patch.Email = normalizeEmail_(data.email);
  if (data.phone !== undefined) patch.Phone = normalizePhone_(data.phone);
  if (data.segment !== undefined) patch.Segment = asText_(data.segment, 80, 'Segmen');
  if (data.tags !== undefined) patch.Tags = asText_(data.tags, 500, 'Tag');
  if (data.notes !== undefined) patch.Notes = asText_(data.notes, 1000, 'Catatan');
  if (data.optOut !== undefined) patch.OptOut = toBool_(data.optOut) ? 'YA' : 'TIDAK';
  if (data.consentWA !== undefined) {
    patch.ConsentWA = toBool_(data.consentWA) ? 'YA' : 'TIDAK';
    patch.ConsentWAAt = toBool_(data.consentWA) ? nowIso_() : '';
  }
  if (data.consentEmail !== undefined) {
    patch.ConsentEmail = toBool_(data.consentEmail) ? 'YA' : 'TIDAK';
    patch.ConsentEmailAt = toBool_(data.consentEmail) ? nowIso_() : '';
  }
  if (patch.OptOut === 'YA') {
    patch.ConsentWA = 'TIDAK';
    patch.ConsentEmail = 'TIDAK';
    patch.ConsentWAAt = '';
    patch.ConsentEmailAt = '';
  }
  updateFields_('CRMContacts', contact._row, patch);
  Object.keys(patch).forEach(function (key) { contact[key] = patch[key]; });
  audit_(session, 'UPDATE', 'CRMContacts', contact.ContactID, reason, { fields: Object.keys(patch) });
  return contactPublic_(contact);
}

function crmInteractionsList_(session, data) {
  requireRole_(session, ['admin', 'petugas']);
  var contactId = asText_(data.contactId, 100, 'contactId');
  var page = pageOptions_(data);
  var rows = objects_('CRMInteractions', BATAS_BARIS_DATA).filter(function (row) {
    return !contactId || String(row.ContactID) === contactId;
  }).sort(function (a, b) { return new Date(b.CreatedAt).getTime() - new Date(a.CreatedAt).getTime(); });
  return paginate_(rows.map(function (row) {
    return {
      id: String(row.InteractionID),
      contactId: String(row.ContactID),
      channel: String(row.Channel),
      direction: String(row.Direction),
      summary: String(row.Summary || ''),
      refId: String(row.RefID || ''),
      actorUserId: String(row.ActorUserID || ''),
      createdAt: isoOrEmpty_(row.CreatedAt)
    };
  }), page);
}

function crmInteractionCreate_(session, data) {
  requireRole_(session, ['admin', 'petugas']);
  var contactId = asText_(data.contactId, 100, 'contactId');
  if (!findBy_('CRMContacts', 'ContactID', contactId, BATAS_BARIS_DATA)) publicError_('Kontak CRM tidak ditemukan.');
  var channel = String(data.channel || '').toUpperCase();
  var direction = String(data.direction || '').toUpperCase();
  if (['WA', 'EMAIL', 'TELEPON', 'KUNJUNGAN', 'LAINNYA'].indexOf(channel) === -1 ||
      ['MASUK', 'KELUAR', 'CATATAN'].indexOf(direction) === -1) publicError_('Kanal atau arah interaksi tidak valid.');
  var summary = asText_(data.summary, 500, 'Ringkasan');
  if (!summary) publicError_('Ringkasan interaksi wajib diisi.');
  var interaction = {
    InteractionID: newId_('INT'),
    ContactID: contactId,
    Channel: channel,
    Direction: direction,
    Summary: summary,
    RefID: asText_(data.refId, 100, 'refId'),
    ActorUserID: session.userId,
    CreatedAt: nowIso_()
  };
  appendRows_('CRMInteractions', [toRow_('CRMInteractions', interaction)]);
  return { id: interaction.InteractionID, createdAt: interaction.CreatedAt };
}

function crmCampaignQueue_(session, data) {
  requireRole_(session, ['admin']);
  if (!toBool_(data.confirmConsent)) publicError_('Konfirmasi bahwa penerima memberi persetujuan wajib diisi.');
  var channel = String(data.channel || '').toUpperCase();
  if (['WA', 'EMAIL'].indexOf(channel) === -1) publicError_('Kanal kampanye harus WA atau EMAIL.');
  ensureChannelConfigured_(channel);
  var message = asText_(data.message, 2000, 'Pesan');
  if (!message) publicError_('Pesan kampanye wajib diisi.');
  var contactIds = Array.isArray(data.contactIds) ? data.contactIds.slice(0, 500) : [];
  var segment = asText_(data.segment, 80, 'Segmen');
  if (!contactIds.length && !segment) publicError_('Pilih kontak atau segmen kampanye.');
  var selected = {};
  contactIds.forEach(function (id) { selected[String(id)] = true; });
  var contacts = objects_('CRMContacts', BATAS_BARIS_DATA).filter(function (contact) {
    if (contactIds.length && !selected[String(contact.ContactID)]) return false;
    return !segment || String(contact.Segment).toLowerCase() === segment.toLowerCase();
  });
  if (contacts.length > 500) publicError_('Maksimal 500 kontak per kampanye.');
  var eligible = contacts.filter(function (contact) {
    if (String(contact.OptOut).toUpperCase() === 'YA') return false;
    if (channel === 'WA') {
      return String(contact.ConsentWA).toUpperCase() === 'YA' && !!contact.Phone;
    }
    return String(contact.ConsentEmail).toUpperCase() === 'YA' && !!contact.Email;
  });
  if (!eligible.length) publicError_('Tidak ada kontak dengan persetujuan dan alamat yang valid.');
  var campaignId = newId_('BLW');
  var now = nowIso_();
  var rows = eligible.map(function (contact) {
    return toRow_('Notifications', {
      NotificationID: newId_('NTF'),
      Channel: channel,
      Recipient: channel === 'WA' ? normalizePhone_(contact.Phone) : normalizeEmail_(contact.Email),
      Name: contact.Name,
      Subject: asText_(data.subject, 150, 'Subjek'),
      Message: message,
      Event: 'CAMPAIGN',
      RefID: campaignId,
      Status: 'Antri',
      Attempts: 0,
      CreatedAt: now,
      ContactID: contact.ContactID
    });
  });
  lockRun_(function () {
    setProp_('QUEUE_PRESENT', '1');
    appendRows_('Notifications', rows);
    appendRows_('WACampaigns', [toRow_('WACampaigns', {
      CampaignID: campaignId,
      Name: asText_(data.name || 'Kampanye', 120, 'Nama kampanye'),
      Message: message,
      Channel: channel,
      Segment: segment,
      QueuedCount: rows.length,
      CreatedBy: session.userId,
      CreatedAt: now,
      Status: 'Antri'
    })]);
  });
  audit_(session, 'QUEUE_CAMPAIGN', 'WACampaigns', campaignId, '', { channel: channel, recipients: rows.length });
  return { campaignId: campaignId, queued: rows.length, skipped: contacts.length - eligible.length };
}

function crmCampaignsList_(session, data) {
  requireRole_(session, ['admin']);
  var page = pageOptions_(data);
  var rows = objects_('WACampaigns', BATAS_BARIS_DATA).sort(function (a, b) {
    return new Date(b.CreatedAt).getTime() - new Date(a.CreatedAt).getTime();
  });
  return paginate_(rows.map(function (row) {
    return {
      id: String(row.CampaignID),
      name: String(row.Name || ''),
      channel: String(row.Channel || ''),
      segment: String(row.Segment || ''),
      queuedCount: Number(row.QueuedCount) || 0,
      status: String(row.Status || ''),
      createdAt: isoOrEmpty_(row.CreatedAt)
    };
  }), page);
}

function notificationsList_(session, data) {
  requireRole_(session, ['admin']);
  var page = pageOptions_(data);
  var rows = objects_('Notifications', BATAS_BARIS_DATA).sort(function (a, b) {
    return new Date(b.CreatedAt).getTime() - new Date(a.CreatedAt).getTime();
  });
  return paginate_(rows.map(function (row) {
    return {
      id: String(row.NotificationID),
      channel: String(row.Channel),
      recipient: String(row.Recipient),
      name: String(row.Name || ''),
      event: String(row.Event || ''),
      refId: String(row.RefID || ''),
      status: String(row.Status || ''),
      attempts: Number(row.Attempts) || 0,
      response: String(row.Response || ''),
      createdAt: isoOrEmpty_(row.CreatedAt),
      sentAt: isoOrEmpty_(row.SentAt)
    };
  }), page);
}

function notificationSettings_(session, data) {
  requireRole_(session, ['admin']);
  if (data.waEnabled !== undefined || data.emailEnabled !== undefined) {
    if (data.waEnabled !== undefined) {
      if (toBool_(data.waEnabled) && !prop_('FONNTE_TOKEN')) publicError_('Token WhatsApp belum dikonfigurasi di Script Properties.');
      setProp_('NOTIF_WA_ENABLED', toBool_(data.waEnabled) ? 'true' : 'false');
    }
    if (data.emailEnabled !== undefined) {
      setProp_('NOTIF_EMAIL_ENABLED', toBool_(data.emailEnabled) ? 'true' : 'false');
    }
    audit_(session, 'UPDATE', 'NotificationSettings', '', '', {});
  }
  return {
    waEnabled: prop_('NOTIF_WA_ENABLED') === 'true',
    emailEnabled: prop_('NOTIF_EMAIL_ENABLED') === 'true',
    waCredentialConfigured: !!prop_('FONNTE_TOKEN')
  };
}

function enqueueMemberEvent_(memberId, event, subject, message, refId) {
  try {
    var member = findBy_('Members', 'MemberID', memberId, BATAS_BARIS_DATA);
    if (!member || !isActive_(member.Status)) return 0;
    var contact = objects_('CRMContacts', BATAS_BARIS_DATA).filter(function (row) {
      return String(row.Source) === 'Members' && String(row.RefID) === String(memberId);
    })[0];
    if (!contact || String(contact.OptOut).toUpperCase() === 'YA') return 0;
    var rows = [];
    if (prop_('NOTIF_WA_ENABLED') === 'true' && prop_('FONNTE_TOKEN') &&
        String(contact.ConsentWA).toUpperCase() === 'YA' && normalizePhone_(contact.Phone)) {
      rows.push(toRow_('Notifications', {
        NotificationID: newId_('NTF'),
        Channel: 'WA',
        Recipient: normalizePhone_(contact.Phone),
        Name: contact.Name,
        Subject: '',
        Message: message,
        Event: event,
        RefID: refId || '',
        Status: 'Antri',
        Attempts: 0,
        CreatedAt: nowIso_(),
        ContactID: contact.ContactID
      }));
    }
    if (prop_('NOTIF_EMAIL_ENABLED') === 'true' && String(contact.ConsentEmail).toUpperCase() === 'YA' &&
        normalizeEmail_(contact.Email)) {
      rows.push(toRow_('Notifications', {
        NotificationID: newId_('NTF'),
        Channel: 'EMAIL',
        Recipient: normalizeEmail_(contact.Email),
        Name: contact.Name,
        Subject: subject,
        Message: message,
        Event: event,
        RefID: refId || '',
        Status: 'Antri',
        Attempts: 0,
        CreatedAt: nowIso_(),
        ContactID: contact.ContactID
      }));
    }
    if (rows.length) {
      lockRun_(function () {
        setProp_('QUEUE_PRESENT', '1');
        appendRows_('Notifications', rows);
      });
    }
    return rows.length;
  } catch (error) {
    recordNotificationQueueFailure_(event);
    return 0;
  }
}

function recordNotificationQueueFailure_(event) {
  var safeEvent = String(event || 'UNKNOWN').toUpperCase().replace(/[^A-Z0-9_]/g, '').slice(0, 40);
  var failedAt = nowIso_();
  try {
    audit_(null, 'NOTIFICATION_QUEUE_FAILURE', 'Notifications', '', 'Antrean notifikasi gagal disimpan.', {
      event: safeEvent,
      code: 'ENQUEUE_FAILED'
    });
  } catch (error) {
    // Telemetri properti tetap dicoba bila sheet audit tidak dapat ditulis.
  }
  try {
    var count = Number(prop_('NOTIF_QUEUE_FAILURE_COUNT') || 0);
    setProps_({
      NOTIF_QUEUE_FAILURE_COUNT: String(isFinite(count) ? count + 1 : 1),
      NOTIF_QUEUE_FAILURE_LAST_AT: failedAt,
      NOTIF_QUEUE_FAILURE_LAST_EVENT: safeEvent
    });
  } catch (error) {
    // Kegagalan pencatatan telemetri tidak boleh membatalkan transaksi.
  }
}

function notificationsTelemetry_(session) {
  requireRole_(session, ['admin']);
  var counts = { queued: 0, processing: 0, sent: 0, failed: 0, cancelled: 0 };
  objects_('Notifications', BATAS_BARIS_DATA).forEach(function (row) {
    var status = String(row.Status || '');
    if (status === 'Antri') counts.queued++;
    else if (status === 'Diproses') counts.processing++;
    else if (status === 'Terkirim') counts.sent++;
    else if (status === 'Gagal') counts.failed++;
    else if (status === 'Batal') counts.cancelled++;
  });
  var enqueueFailures = Number(prop_('NOTIF_QUEUE_FAILURE_COUNT') || 0);
  if (!isFinite(enqueueFailures) || enqueueFailures < 0) enqueueFailures = 0;
  return {
    queue: counts,
    enqueueFailures: enqueueFailures,
    lastEnqueueFailureAt: prop_('NOTIF_QUEUE_FAILURE_LAST_AT') || '',
    lastEnqueueFailureEvent: prop_('NOTIF_QUEUE_FAILURE_LAST_EVENT') || ''
  };
}

function ensureChannelConfigured_(channel) {
  if (channel === 'WA') {
    if (prop_('NOTIF_WA_ENABLED') !== 'true' || !prop_('FONNTE_TOKEN')) publicError_('Kanal WhatsApp belum diaktifkan atau kredensial belum dipasang.');
  } else if (prop_('NOTIF_EMAIL_ENABLED') !== 'true') {
    publicError_('Kanal email belum diaktifkan.');
  }
}

function canSendNotification_(notification) {
  if (notification.Channel === 'WA') {
    if (prop_('NOTIF_WA_ENABLED') !== 'true' || !prop_('FONNTE_TOKEN')) return false;
  } else if (notification.Channel === 'EMAIL') {
    if (prop_('NOTIF_EMAIL_ENABLED') !== 'true') return false;
  } else return false;
  if (!notification.ContactID) return true;
  var contact = findBy_('CRMContacts', 'ContactID', notification.ContactID, BATAS_BARIS_DATA);
  if (!contact || String(contact.OptOut).toUpperCase() === 'YA') return false;
  return notification.Channel === 'WA'
    ? String(contact.ConsentWA).toUpperCase() === 'YA'
    : String(contact.ConsentEmail).toUpperCase() === 'YA';
}

function prosesAntrianNotif() {
  if (prop_('QUEUE_PRESENT') !== '1') return;
  var claimed = lockRun_(function () {
    var pending = objects_('Notifications', BATAS_BARIS_DATA).filter(function (row) {
      if (String(row.Status) === 'Antri') return true;
      return String(row.Status) === 'Diproses' &&
        Date.now() - new Date(row.ClaimedAt || 0).getTime() > 10 * 60 * 1000;
    }).slice(0, 10);
    pending.forEach(function (row) {
      updateFields_('Notifications', row._row, {
        Status: 'Diproses',
        Attempts: (Number(row.Attempts) || 0) + 1,
        ClaimedAt: nowIso_()
      });
      row.Attempts = (Number(row.Attempts) || 0) + 1;
    });
    return pending;
  });
  if (!claimed.length) {
    clearQueueFlagIfIdle_();
    return;
  }
  claimed.forEach(function (notification) {
    var outcome;
    try {
      if (!canSendNotification_(notification)) {
        outcome = { success: false, skipped: true, response: 'Dilewati: kanal nonaktif atau persetujuan tidak tersedia.' };
      } else {
        outcome = sendNotification_(notification);
      }
    } catch (error) {
      outcome = { success: false, response: 'Pengiriman gagal.' };
    }
    var status = outcome.success ? 'Terkirim' :
      (outcome.skipped ? 'Batal' : (Number(notification.Attempts) >= 3 ? 'Gagal' : 'Antri'));
    lockRun_(function () {
      updateFields_('Notifications', notification._row, {
        Status: status,
        Response: outcome.response,
        SentAt: outcome.success ? nowIso_() : '',
        ClaimedAt: ''
      });
      if (outcome.success && notification.ContactID) {
        var contact = findBy_('CRMContacts', 'ContactID', notification.ContactID, BATAS_BARIS_DATA);
        if (contact) {
          updateFields_('CRMContacts', contact._row, {
            MessagesSent: (Number(contact.MessagesSent) || 0) + 1,
            LastContactAt: nowIso_(),
            UpdatedAt: nowIso_()
          });
          appendRows_('CRMInteractions', [toRow_('CRMInteractions', {
            InteractionID: newId_('INT'),
            ContactID: notification.ContactID,
            Channel: notification.Channel,
            Direction: 'KELUAR',
            Summary: 'Pesan antrean ' + String(notification.Event || 'notifikasi'),
            RefID: String(notification.RefID || ''),
            ActorUserID: 'SYSTEM',
            CreatedAt: nowIso_()
          })]);
        }
      }
    });
  });
  var campaigns = {};
  claimed.forEach(function (notification) {
    if (String(notification.Event) === 'CAMPAIGN' && notification.RefID) campaigns[String(notification.RefID)] = true;
  });
  Object.keys(campaigns).forEach(function (campaignId) {
    lockRun_(function () {
      var jobs = objects_('Notifications', BATAS_BARIS_DATA).filter(function (row) {
        return String(row.RefID) === campaignId && String(row.Event) === 'CAMPAIGN';
      });
      if (jobs.some(function (row) { return ['Terkirim', 'Gagal', 'Batal'].indexOf(String(row.Status)) === -1; })) return;
      var campaign = findBy_('WACampaigns', 'CampaignID', campaignId, BATAS_BARIS_DATA);
      if (!campaign) return;
      var sent = jobs.filter(function (row) { return String(row.Status) === 'Terkirim'; }).length;
      updateFields_('WACampaigns', campaign._row, {
        Status: sent === jobs.length ? 'Selesai' : (sent ? 'Selesai sebagian' : 'Gagal')
      });
    });
  });
  clearQueueFlagIfIdle_();
}

function clearQueueFlagIfIdle_() {
  lockRun_(function () {
    var pending = objects_('Notifications', BATAS_BARIS_DATA).some(function (row) {
      return String(row.Status) === 'Antri' || String(row.Status) === 'Diproses';
    });
    if (pending) setProp_('QUEUE_PRESENT', '1');
    else delProp_('QUEUE_PRESENT');
  });
}

function sendNotification_(notification) {
  if (notification.Channel === 'WA') {
    var response = UrlFetchApp.fetch('https://api.fonnte.com/send', {
      method: 'post',
      headers: { Authorization: prop_('FONNTE_TOKEN') },
      payload: {
        target: phoneTo62_(notification.Recipient),
        message: String(notification.Message || '')
      },
      muteHttpExceptions: true
    });
    var code = response.getResponseCode();
    var success = code >= 200 && code < 300;
    if (success) {
      try {
        var parsed = JSON.parse(response.getContentText());
        success = parsed.status === true;
      } catch (error) {
        success = false;
      }
    }
    return { success: success, response: success ? 'Terkirim ke gateway.' : 'Gateway menolak pesan (HTTP ' + code + ').' };
  }
  MailApp.sendEmail({
    to: normalizeEmail_(notification.Recipient),
    subject: String(notification.Subject || 'Notifikasi Bank Sampah Digital'),
    body: String(notification.Message || ''),
    name: 'Bank Sampah Digital'
  });
  return { success: true, response: 'Email dikirim.' };
}

function syncCrmMember_(member) {
  var existing = objects_('CRMContacts', BATAS_BARIS_DATA).filter(function (contact) {
    return String(contact.Source) === 'Members' && String(contact.RefID) === String(member.MemberID);
  })[0];
  var now = nowIso_();
  var values = {
    Name: member.FullName,
    Email: normalizeEmail_(member.Email),
    Phone: member.Phone,
    Segment: 'Nasabah',
    Source: 'Members',
    RefID: member.MemberID,
    ConsentWA: String(member.ConsentWA || 'TIDAK'),
    ConsentEmail: String(member.ConsentEmail || 'TIDAK'),
    ConsentWAAt: member.ConsentWAAt || '',
    ConsentEmailAt: member.ConsentEmailAt || '',
    UpdatedAt: now
  };
  if (existing) {
    if (String(existing.OptOut).toUpperCase() === 'YA') {
      values.ConsentWA = 'TIDAK';
      values.ConsentEmail = 'TIDAK';
      values.ConsentWAAt = '';
      values.ConsentEmailAt = '';
    }
    updateFields_('CRMContacts', existing._row, values);
  } else {
    values.ContactID = newId_('CRM');
    values.Tags = '';
    values.WAStatus = '';
    values.LastWAValidation = '';
    values.EmailValid = 'TIDAK';
    values.OptOut = 'TIDAK';
    values.Notes = '';
    values.MessagesSent = 0;
    values.CreatedAt = now;
    appendRows_('CRMContacts', [toRow_('CRMContacts', values)]);
  }
}

function normalizeEmail_(value) {
  var email = String(value || '').trim().toLowerCase();
  if (!email) return '';
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) publicError_('Format email tidak valid.');
  return email;
}

function classifyWaste_(session, data) {
  requireRole_(session, ['admin', 'petugas']);
  var mimeType = String(data.mimeType || '').toLowerCase();
  var base64 = String(data.imageBase64 || '').replace(/^data:[^;]+;base64,/, '');
  var allowed = ['image/jpeg', 'image/png', 'image/webp'];
  if (allowed.indexOf(mimeType) === -1 || !base64 || base64.length > 4000000 ||
      !/^[A-Za-z0-9+/]*={0,2}$/.test(base64)) {
    publicError_('Foto harus JPEG, PNG, atau WebP dan maksimal 3 MB.');
  }
  if (!toBool_(data.consentExternalProcessing)) {
    publicError_('Persetujuan pengiriman foto ke penyedia klasifikasi wajib diberikan.');
  }
  var scanId = newId_('SCN');
  var providerUrl = prop_('AI_API_URL');
  var providerKey = prop_('AI_API_KEY');
  var categories = getActiveCategories_();
  if (!providerUrl || !/^https:\/\//i.test(providerUrl) || !providerKey) {
    saveScan_(scanId, data, '', '', 'TidakTersedia');
    publicError_('Klasifikasi AI belum tersedia; lanjutkan dengan memilih kategori secara manual.');
  }
  try {
    var response = UrlFetchApp.fetch(providerUrl, {
      method: 'post',
      contentType: 'application/json',
      headers: { Authorization: 'Bearer ' + providerKey },
      payload: JSON.stringify({
        image: { mimeType: mimeType, data: base64 },
        categories: categories.map(function (category) { return { id: category.id, name: category.name }; }),
        prompt: 'Pilih kategori sampah paling sesuai. Kembalikan categoryId dan confidence 0 sampai 1.'
      }),
      muteHttpExceptions: true
    });
    if (response.getResponseCode() < 200 || response.getResponseCode() >= 300) throw new Error('provider');
    var parsed = JSON.parse(response.getContentText());
    var categoryId = String(parsed.categoryId || (parsed.result && parsed.result.categoryId) || '');
    var confidence = Number(parsed.confidence !== undefined ? parsed.confidence : (parsed.result && parsed.result.confidence));
    var match = categories.filter(function (category) { return category.id === categoryId; })[0];
    if (!match || !isFinite(confidence) || confidence < 0 || confidence > 1) throw new Error('provider');
    saveScan_(scanId, data, categoryId, confidence, 'Disarankan');
    return { scanId: scanId, suggestedCategoryId: categoryId, confidence: confidence, requiresStaffConfirmation: true };
  } catch (error) {
    saveScan_(scanId, data, '', '', 'Gagal');
    publicError_('Klasifikasi AI tidak tersedia; lanjutkan dengan memilih kategori secara manual.');
  }
}

function scansList_(session, data) {
  requireRole_(session, ['admin', 'petugas']);
  var depositId = asText_(data.depositId, 100, 'depositId');
  var page = pageOptions_(data);
  var rows = objects_('Scans', BATAS_BARIS_DATA).filter(function (scan) {
    return !depositId || String(scan.DepositID) === depositId;
  }).sort(function (a, b) { return new Date(b.CreatedAt).getTime() - new Date(a.CreatedAt).getTime(); });
  return paginate_(rows.map(function (scan) {
    return {
      id: String(scan.ScanID),
      depositId: String(scan.DepositID || ''),
      suggestedCategoryId: String(scan.SuggestedCategoryID || ''),
      confidence: scan.Confidence === '' ? null : Number(scan.Confidence),
      confirmedCategoryId: String(scan.ConfirmedCategoryID || ''),
      status: String(scan.Status || ''),
      createdAt: isoOrEmpty_(scan.CreatedAt)
    };
  }), page);
}

function scanConfirm_(session, data) {
  requireRole_(session, ['admin', 'petugas']);
  var scanId = asText_(data.scanId, 100, 'scanId');
  var categoryId = asText_(data.categoryId, 100, 'categoryId');
  return lockRun_(function () {
    var scan = findBy_('Scans', 'ScanID', scanId, BATAS_BARIS_DATA);
    if (!scan || ['Disarankan', 'Dikonfirmasi'].indexOf(String(scan.Status)) === -1) {
      publicError_('Hasil scan tidak dapat dikonfirmasi.');
    }
    var category = getActiveCategories_().filter(function (item) { return item.id === categoryId; })[0];
    if (!category) publicError_('Kategori yang dipilih tidak aktif.');
    updateFields_('Scans', scan._row, {
      ConfirmedCategoryID: categoryId,
      Status: 'Dikonfirmasi'
    });
    audit_(session, 'CONFIRM', 'Scans', scan.ScanID, '', { categoryId: categoryId });
    return { scanId: scan.ScanID, confirmedCategoryId: categoryId, status: 'Dikonfirmasi' };
  });
}

function saveScan_(scanId, data, categoryId, confidence, status) {
  appendRows_('Scans', [toRow_('Scans', {
    ScanID: scanId,
    SuggestedCategoryID: categoryId,
    Confidence: confidence,
    ConfirmedCategoryID: '',
    Status: status,
    CreatedAt: nowIso_(),
    PhotoFileID: ''
  })]);
}

