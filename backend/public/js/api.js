/* ============================================================
   api.js — Comunicación con el backend
   Usa express-session: el servidor guarda la sesión y el
   navegador envía la cookie automáticamente en cada petición.
   ============================================================ */

// ── Fetch base ────────────────────────────────────────────────
async function apiFetch(path, options = {}) {
  const res = await fetch(`/api${path}`, {
    ...options,
    credentials: 'include',   // envía la cookie de sesión automáticamente
    headers: {
      'Content-Type': 'application/json',
      ...options.headers
    }
  });

  // Sin sesión → redirigir al login
  if (res.status === 401) {
    window.location.href = '/login.html';
    return null;
  }

  // Para CSV/PDF devolver el Response completo
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    if (!res.ok) throw new Error(`Error ${res.status}`);
    return res;
  }

  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `Error ${res.status}`);
  return data;
}

// ── Atajos CRUD ───────────────────────────────────────────────
const api = {
  get:    (path)       => apiFetch(path),
  post:   (path, body) => apiFetch(path, { method: 'POST',   body: JSON.stringify(body) }),
  put:    (path, body) => apiFetch(path, { method: 'PUT',    body: JSON.stringify(body) }),
  delete: (path)       => apiFetch(path, { method: 'DELETE' }),
};

// ── Verificar sesión activa ───────────────────────────────────
// Pregunta al servidor "¿sigo logueado?" usando la cookie.
// Si el servidor dice 401, apiFetch redirige al login solo.
async function requireAuth() {
  try {
    const data = await apiFetch('/auth/me');
    if (!data) return false;
    window._user = data.user;
    return true;
  } catch {
    window.location.href = '/login.html';
    return false;
  }
}

// ── Datos del usuario actual ──────────────────────────────────
function getUser() { return window._user || null; }

// ── Logout ────────────────────────────────────────────────────
async function logout() {
  try { await api.post('/auth/logout'); } catch (_) {}
  window.location.href = '/login.html';
}

// ── Mostrar nombre en el sidebar ──────────────────────────────
function renderUserInfo() {
  const user = getUser();
  const el   = document.getElementById('sidebar-user');
  if (el && user) {
    el.innerHTML = `<strong>${user.nombre || user.username}</strong>${user.rol}`;
  }
}

// ── Modal helpers ─────────────────────────────────────────────
function openModal(id)  { document.getElementById(id).classList.add('open'); }
function closeModal(id) { document.getElementById(id).classList.remove('open'); }

// ── Toast notifications ───────────────────────────────────────
function toast(msg, type = 'info') {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    document.body.appendChild(container);
  }
  const el = document.createElement('div');
  el.className   = `toast ${type}`;
  el.textContent = msg;
  container.appendChild(el);
  setTimeout(() => el.remove(), 3500);
}

// ── Formateo ──────────────────────────────────────────────────
function formatQ(n) {
  return 'Q ' + parseFloat(n || 0).toLocaleString('es-GT', {
    minimumFractionDigits: 2, maximumFractionDigits: 2
  });
}
function formatDate(d) {
  return new Date(d).toLocaleString('es-GT', {
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit'
  });
}

// ── Tabs ──────────────────────────────────────────────────────
function initTabs(containerSel) {
  const container = document.querySelector(containerSel);
  if (!container) return;
  const btns  = container.querySelectorAll('.tab-btn');
  const panes = container.querySelectorAll('.tab-pane');
  btns.forEach(btn => {
    btn.addEventListener('click', () => {
      btns.forEach(b  => b.classList.remove('active'));
      panes.forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      const target = document.getElementById(btn.dataset.tab);
      if (target) target.classList.add('active');
    });
  });
  if (btns.length) btns[0].click();
}
