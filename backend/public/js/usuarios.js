/* usuarios.js */
let usuarios = [];

(async () => {
  if (!(await requireRol('admin'))) return;
  renderUserInfo();
  applyRolUI();
  await Promise.all([cargarUsuarios(), cargarEmpleados()]);
})();

async function cargarUsuarios() {
  try {
    usuarios = await api.get('/usuarios');
    renderTabla(usuarios);
    document.getElementById('total-count').textContent = `${usuarios.length} usuarios`;
  } catch (err) { toast(err.message, 'error'); }
}

async function cargarEmpleados() {
  try {
    const empleados = await api.get('/empleados');
    const sel = document.getElementById('usr-empleado');
    sel.innerHTML = '<option value="">Seleccionar empleado...</option>' +
      empleados.map(e => `<option value="${e.id_empleado}">${e.nombre} ${e.apellido} — ${e.cargo}</option>`).join('');
  } catch (_) {}
}

const ROL_STYLE = {
  admin:      'background:#7c3aed;color:#fff',
  supervisor: 'background:#2563eb;color:#fff',
  cajero:     'background:#059669;color:#fff',
  almacenero: 'background:#d97706;color:#fff',
  consulta:   'background:#6b7280;color:#fff'
};

function renderTabla(lista) {
  const tbody = document.getElementById('body-usuarios');
  if (!lista.length) {
    tbody.innerHTML = '<tr><td colspan="8" class="empty-state"><p>Sin usuarios registrados</p></td></tr>';
    return;
  }
  tbody.innerHTML = lista.map(u => `
    <tr>
      <td>${u.id_usuario}</td>
      <td><strong>${u.username}</strong></td>
      <td><span style="${ROL_STYLE[u.rol] || ''};padding:2px 8px;border-radius:12px;font-size:0.75rem;font-weight:600">${u.rol}</span></td>
      <td>${u.empleado || '—'}</td>
      <td>${u.cargo   || '—'}</td>
      <td>
        <span class="badge ${u.activo ? 'badge-success' : 'badge-danger'}">
          ${u.activo ? 'Activo' : 'Inactivo'}
        </span>
      </td>
      <td>${u.created_at ? new Date(u.created_at).toLocaleDateString('es-GT') : '—'}</td>
      <td>
        <button class="btn btn-sm ${u.activo ? 'btn-outline' : 'btn-primary'}"
                onclick="toggleEstado(${u.id_usuario}, ${!u.activo})">
          ${u.activo ? 'Desactivar' : 'Activar'}
        </button>
      </td>
    </tr>`).join('');
}

async function guardarUsuario(e) {
  e.preventDefault();
  const body = {
    username:    document.getElementById('usr-username').value.trim(),
    password:    document.getElementById('usr-password').value,
    rol:         document.getElementById('usr-rol').value,
    id_empleado: parseInt(document.getElementById('usr-empleado').value)
  };
  try {
    const r = await api.post('/usuarios', body);
    toast(r.message, 'success');
    closeModal('modal-nuevo-usuario');
    document.getElementById('form-usuario').reset();
    await cargarUsuarios();
  } catch (err) { toast(err.message, 'error'); }
}

async function toggleEstado(id, nuevoEstado) {
  try {
    await apiFetch(`/usuarios/${id}/estado`, {
      method: 'PATCH',
      body: JSON.stringify({ activo: nuevoEstado })
    });
    toast(`Usuario ${nuevoEstado ? 'activado' : 'desactivado'} correctamente.`, 'success');
    await cargarUsuarios();
  } catch (err) { toast(err.message, 'error'); }
}
