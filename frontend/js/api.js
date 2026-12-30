// Central Fetch wrapper, escaping, dismissible toasts, and shared form/password helpers
async function api(path, method = 'GET', body) {
  const token = sessionStorage.getItem('token');
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = 'Bearer ' + token;

  let res;
  try {
    res = await fetch(API_URL + path, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined
    });
  } catch {
    throw new Error('Could not reach the server. Please check your connection and try again.');
  }

  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && location.pathname.endsWith('dashboard.html')) {
    sessionStorage.removeItem('token');
    location.href = 'index.html#login';
    throw new Error('Your session has expired. Please log in again.');
  }
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

// Escapes user-provided text before inserting into HTML
const safe = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

let toastTimer;
function say(text, type = 'success') {
  const box = document.getElementById('msg');
  if (!box) return;
  box.className = type === 'error' ? 'error' : '';
  box.innerHTML = `<span>${safe(text)}</span><button type="button" class="toast-close" aria-label="Dismiss notification">&times;</button>`;
  const closeBtn = box.querySelector('.toast-close');
  if (closeBtn) {
    closeBtn.onclick = () => {
      box.innerHTML = '';
      box.className = '';
      clearTimeout(toastTimer);
    };
  }
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    box.innerHTML = '';
    box.className = '';
  }, 5000);
}

async function withBusyButton(form, fn, busyLabel = 'Please wait...') {
  const btn = form.querySelector('button[type="submit"], button:not([type])');
  const prev = btn ? btn.textContent : '';
  if (btn) {
    btn.disabled = true;
    btn.textContent = busyLabel;
  }
  try {
    await fn();
  } catch (err) {
    say(err.message, 'error');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = prev;
    }
  }
}

// Wires show/hide password buttons and live password-strength rule lists inside any container
function wirePasswordTools(root = document) {
  root.querySelectorAll('.pwd-toggle').forEach(btn => {
    if (btn.dataset.wired) return;
    btn.dataset.wired = '1';
    btn.onclick = () => {
      const wrap = btn.closest('.password-wrap');
      const field = wrap && wrap.querySelector('input');
      if (!field) return;
      const show = field.type === 'password';
      field.type = show ? 'text' : 'password';
      btn.textContent = show ? 'Hide' : 'Show';
      btn.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
      btn.setAttribute('aria-pressed', String(show));
    };
  });

  root.querySelectorAll('input[data-strength-meter]').forEach(input => {
    if (input.dataset.wired) return;
    input.dataset.wired = '1';
    const list = document.getElementById(input.dataset.strengthMeter);
    if (!list) return;
    const update = () => {
      const v = input.value;
      const checks = {
        len: v.length >= 9,
        upper: /[A-Z]/.test(v),
        sym: /[^A-Za-z0-9\s]/.test(v)
      };
      list.querySelectorAll('li[data-rule]').forEach(li => {
        li.classList.toggle('ok', Boolean(checks[li.dataset.rule]));
      });
    };
    input.addEventListener('input', update);
    update();
  });
}

window.addEventListener('unhandledrejection', e => {
  const msg = e.reason && e.reason.message ? e.reason.message : 'Something went wrong';
  say(msg, 'error');
});
