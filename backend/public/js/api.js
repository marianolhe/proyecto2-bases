/* api.js */

async function apiFetch(path, options = {}) {
  const res = await fetch(`/api${path}`, {
    ...options,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...options.headers
    }
  });

  if (res.status === 401 && !window.location.pathname.includes('login')) {
    window.location.href = '/login.html';
    return null;
  }

  if (res.status === 403) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Acceso denegado: no tienes permisos para esta acción.');
  }

  // devolver Response completo para CSV/PDF
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    if (!res.ok) throw new Error(`Error ${res.status}`);
    return res;
  }

  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `Error ${res.status}`);
  return data;
}

const api = {
  get:    (path)       => apiFetch(path),
  post:   (path, body) => apiFetch(path, { method: 'POST',   body: JSON.stringify(body) }),
  put:    (path, body) => apiFetch(path, { method: 'PUT',    body: JSON.stringify(body) }),
  delete: (path)       => apiFetch(path, { method: 'DELETE' }),
};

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

function getUser() { return window._user || null; }

function hasRol(...roles) {
  const user = getUser();
  return user ? roles.includes(user.rol) : false;
}

async function requireRol(...roles) {
  if (!(await requireAuth())) return false;
  if (!hasRol(...roles)) {
    document.body.innerHTML = `
      <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;
                  height:100vh;font-family:sans-serif;color:#6b7280;">
        <h2 style="color:#dc2626;">Acceso denegado</h2>
        <p>Tu rol <strong>${getUser()?.rol}</strong> no tiene permisos para ver esta página.</p>
        <a href="/dashboard.html" style="margin-top:1rem;color:#2563eb;">Volver al dashboard</a>
      </div>`;
    return false;
  }
  return true;
}

async function logout() {
  try { await api.post('/auth/logout'); } catch (_) {}
  window.location.href = '/login.html';
}

const ROL_LABELS = {
  admin:       'Administrador',
  supervisor:  'Supervisor',
  cajero:      'Cajero',
  almacenero:  'Almacenero',
  consulta:    'Consulta'
};

const ROL_COLORS = {
  admin:       '#7c3aed',
  supervisor:  '#2563eb',
  cajero:      '#059669',
  almacenero:  '#d97706',
  consulta:    '#6b7280'
};

function renderUserInfo() {
  const user = getUser();
  const el   = document.getElementById('sidebar-user');
  if (el && user) {
    const color = ROL_COLORS[user.rol] || '#6b7280';
    const label = ROL_LABELS[user.rol] || user.rol;
    el.innerHTML = `
      <strong>${user.nombre || user.username}</strong>
      <span style="background:${color};color:#fff;padding:2px 8px;border-radius:12px;
                   font-size:0.7rem;font-weight:600;">${label}</span>`;
  }
}

function applyRolUI() {
  const user = getUser();
  if (!user) return;

  // nav: ocultar ítems según rol
  const navRules = {
    'nav-reportes': ['admin', 'supervisor'],
    'nav-empleados': ['admin', 'supervisor'],
    'nav-usuarios':  ['admin']
  };
  for (const [id, roles] of Object.entries(navRules)) {
    const el = document.getElementById(id);
    if (el) el.style.display = roles.includes(user.rol) ? '' : 'none';
  }

  // botones: ocultar según rol
  document.querySelectorAll('[data-rol-required]').forEach(el => {
    const required = el.dataset.rolRequired.split(',').map(r => r.trim());
    if (!required.includes(user.rol)) el.style.display = 'none';
  });
}

function openModal(id)  { document.getElementById(id).classList.add('open'); }
function closeModal(id) { document.getElementById(id).classList.remove('open'); }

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
