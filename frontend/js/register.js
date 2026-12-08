(function () {
  'use strict';

  function injectRegisterUI() {
    const app = document.getElementById('app');
    if (!app) return;

    const observer = new MutationObserver(() => {
      const form = app.querySelector('form');
      if (!form || document.getElementById('btn-toggle-register')) return;

      const toggleWrap = document.createElement('div');
      toggleWrap.style.cssText = 'margin-top:14px;text-align:center;font-size:13px;';
      toggleWrap.innerHTML =
        'Belum punya akun? <button type="button" id="btn-toggle-register" style="background:none;border:none;color:#1b4332;font-weight:700;cursor:pointer;text-decoration:underline;">Daftar Akun Baru</button>';
      form.appendChild(toggleWrap);

      if (!document.getElementById('register-modal')) {
        const modal = document.createElement('div');
        modal.id = 'register-modal';
        modal.style.cssText =
          'display:none;position:fixed;inset:0;background:rgba(0,0,0,0.55);z-index:9999;align-items:center;justify-content:center;padding:16px;';
        modal.innerHTML = `
          <div style="background:#fff;border-radius:14px;max-width:400px;width:100%;padding:24px;box-shadow:0 12px 30px rgba(0,0,0,0.2);">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
              <h2 style="margin:0;font-size:18px;color:#1b4332;">Daftar Akun Baru</h2>
              <button type="button" id="btn-close-register" style="background:none;border:none;font-size:20px;cursor:pointer;">✕</button>
            </div>
            <form id="form-register" style="display:flex;flex-direction:column;gap:12px;">
              <div>
                <label style="display:block;font-size:12px;font-weight:600;margin-bottom:4px;">Nama Lengkap</label>
                <input id="reg-name" type="text" required placeholder="Contoh: Salwa" style="width:100%;padding:10px;border:1px solid #ccc;border-radius:8px;box-sizing:border-box;">
              </div>
              <div>
                <label style="display:block;font-size:12px;font-weight:600;margin-bottom:4px;">Nomor HP</label>
                <input id="reg-phone" type="tel" required placeholder="Contoh: 08123456789" style="width:100%;padding:10px;border:1px solid #ccc;border-radius:8px;box-sizing:border-box;">
              </div>
              <div>
                <label style="display:block;font-size:12px;font-weight:600;margin-bottom:4px;">Daftar Sebagai</label>
                <select id="reg-role" style="width:100%;padding:10px;border:1px solid #ccc;border-radius:8px;box-sizing:border-box;">
                  <option value="nasabah">Nasabah</option>
                  <option value="petugas">Petugas Bank Sampah</option>
                </select>
              </div>
              <div>
                <label style="display:block;font-size:12px;font-weight:600;margin-bottom:4px;">Buat PIN (6 Angka)</label>
                <input id="reg-pin" type="password" inputmode="numeric" maxlength="12" required placeholder="Masukkan 6 angka PIN" style="width:100%;padding:10px;border:1px solid #ccc;border-radius:8px;box-sizing:border-box;">
              </div>
              <p id="reg-msg" style="margin:0;font-size:12px;color:#b91c1c;display:none;"></p>
              <button type="submit" id="btn-submit-register" style="background:#1b4332;color:#fff;border:none;padding:11px;border-radius:8px;font-weight:600;cursor:pointer;margin-top:4px;">Simpan Pendaftaran</button>
            </form>
          </div>
        `;
        document.body.appendChild(modal);

        document.getElementById('btn-close-register').onclick = () => (modal.style.display = 'none');

        document.getElementById('form-register').onsubmit = async (e) => {
          e.preventDefault();
          e.stopPropagation();
          const btn = document.getElementById('btn-submit-register');
          const msg = document.getElementById('reg-msg');
          msg.style.display = 'none';
          btn.disabled = true;
          btn.textContent = 'Mendaftarkan...';

          const nama = document.getElementById('reg-name').value.trim();
          const phone = document.getElementById('reg-phone').value.trim();
          const role = document.getElementById('reg-role').value;
          const pin = document.getElementById('reg-pin').value.trim();

          try {
            const endpoint =
              (window.BankSampahConfig && (window.BankSampahConfig.GAS_URL || window.BankSampahConfig.apiUrl || window.BankSampahConfig.endpoint)) ||
              'https://script.google.com/macros/s/AKfycbxqUF9OmmWxTPA0GkDFIYsEYdZ0XV32oiKMAf5gKYVpc8s_ZSLh9RU_DR8En_OtBKGm/exec';

            const res = await fetch(endpoint, {
              method: 'POST',
              headers: { 'Content-Type': 'text/plain;charset=utf-8' },
              body: JSON.stringify({ action: 'register', name: nama, phone: phone, role: role, pin: pin })
            });
            const json = await res.json();

            if (json.success) {
              modal.style.display = 'none';
              // Otomatis isikan ke form login utama dan klik Masuk
              const loginForm = app.querySelector('form');
              const inputs = loginForm ? loginForm.querySelectorAll('input') : [];
              if (inputs.length >= 2) {
                inputs[0].value = phone || nama;
                inputs[0].dispatchEvent(new Event('input', { bubbles: true }));
                inputs[1].value = pin;
                inputs[1].dispatchEvent(new Event('input', { bubbles: true }));
                const loginBtn = loginForm.querySelector('button[type="submit"]');
                if (loginBtn) loginBtn.click();
              } else {
                alert('Pendaftaran berhasil! Silakan masuk menggunakan Nomor HP: ' + phone + ' dan PIN Anda.');
              }
            } else {
              msg.textContent = json.message || 'Pendaftaran gagal.';
              msg.style.display = 'block';
            }
          } catch (err) {
            msg.textContent = 'Gagal terhubung ke server: ' + err.message;
            msg.style.display = 'block';
          } finally {
            btn.disabled = false;
            btn.textContent = 'Simpan Pendaftaran';
          }
        };
      }

      document.getElementById('btn-toggle-register').onclick = () => {
        document.getElementById('register-modal').style.display = 'flex';
      };
    });

    observer.observe(app, { childList: true, subtree: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', injectRegisterUI);
  } else {
    injectRegisterUI();
  }
})();