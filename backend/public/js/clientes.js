/* clientes.js */
let clientes = [];
let soloConVentas = false;

// Verificar sesión al cargar la página
(async () => {
  if (!(await requireAuth())) return;
  renderUserInfo();
  applyRolUI();
  // ocultar "Nuevo Cliente" para roles de solo consulta/almacenero
  if (!hasRol('admin', 'supervisor', 'cajero')) {
    const btn = document.querySelector('.topbar .btn-primary');
    if (btn) btn.style.display = 'none';
  }
  await cargarClientes();
})();

async function cargarClientes() {
  try {
    const url = soloConVentas ? '/clientes?con_ventas=true' : '/clientes';
    clientes = await api.get(url);
    renderTabla(clientes);
    document.getElementById('total-count').textContent = `${clientes.length} clientes`;
  } catch (err) { toast(err.message, 'error'); }
}

function renderTabla(lista) {
  const tbody = document.getElementById('body-clientes');
  if (!lista.length) {
    tbody.innerHTML = '<tr><td colspan="8" class="empty-state"><p>Sin clientes encontrados</p></td></tr>';
    return;
  }
  tbody.innerHTML = lista.map(c => `
    <tr>
      <td>${c.id_cliente}</td>
      <td><strong>${c.nombre} ${c.apellido}</strong></td>
      <td>${c.telefono || '<span class="text-muted">—</span>'}</td>
      <td>${c.email || '<span class="text-muted">—</span>'}</td>
      <td class="text-muted">${c.direccion || '—'}</td>
      <td class="text-muted">${c.nit || '—'}</td>
      <td class="text-muted">${new Date(c.created_at).toLocaleDateString('es-GT')}</td>
      <td>
        <button class="btn btn-outline btn-sm btn-icon" onclick="editarCliente(${c.id_cliente})" title="Editar">✏️</button>
        <button class="btn btn-danger btn-sm btn-icon"  onclick="eliminarCliente(${c.id_cliente})" title="Eliminar">🗑️</button>
      </td>
    </tr>`).join('');
}

function filtrar() {
  const q = document.getElementById('buscar').value.toLowerCase();
  renderTabla(clientes.filter(c =>
    `${c.nombre} ${c.apellido}`.toLowerCase().includes(q) ||
    (c.email || '').toLowerCase().includes(q) ||
    (c.nit   || '').toLowerCase().includes(q)
  ));
}

function toggleConVentas() {
  soloConVentas = !soloConVentas;
  const btn = document.getElementById('btn-con-ventas');
  btn.textContent = soloConVentas ? '✓ Mostrando solo con compras' : 'Ver solo con compras';
  btn.className   = soloConVentas ? 'btn btn-success btn-sm' : 'btn btn-info btn-sm';
  cargarClientes();
}

function abrirModalNuevo() {
  document.getElementById('modal-titulo').textContent  = 'Nuevo Cliente';
  document.getElementById('cli-id').value      = '';
  document.getElementById('cli-nombre').value  = '';
  document.getElementById('cli-apellido').value= '';
  document.getElementById('cli-telefono').value= '';
  document.getElementById('cli-email').value   = '';
  document.getElementById('cli-nit').value     = '';
  document.getElementById('cli-direccion').value='';
  document.getElementById('form-error').style.display = 'none';
  openModal('modal-cliente');
}

async function editarCliente(id) {
  try {
    const c = await api.get(`/clientes/${id}`);
    document.getElementById('modal-titulo').textContent  = 'Editar Cliente';
    document.getElementById('cli-id').value       = c.id_cliente;
    document.getElementById('cli-nombre').value   = c.nombre;
    document.getElementById('cli-apellido').value = c.apellido;
    document.getElementById('cli-telefono').value = c.telefono || '';
    document.getElementById('cli-email').value    = c.email    || '';
    document.getElementById('cli-nit').value      = c.nit      || '';
    document.getElementById('cli-direccion').value= c.direccion|| '';
    document.getElementById('form-error').style.display = 'none';
    openModal('modal-cliente');
  } catch (err) { toast(err.message, 'error'); }
}

async function guardarCliente() {
  const id  = document.getElementById('cli-id').value;
  const err = document.getElementById('form-error');
  err.style.display = 'none';

  const body = {
    nombre:    document.getElementById('cli-nombre').value.trim(),
    apellido:  document.getElementById('cli-apellido').value.trim(),
    telefono:  document.getElementById('cli-telefono').value.trim() || null,
    email:     document.getElementById('cli-email').value.trim()    || null,
    nit:       document.getElementById('cli-nit').value.trim()      || null,
    direccion: document.getElementById('cli-direccion').value.trim()|| null,
  };

  if (!body.nombre || !body.apellido) {
    err.textContent   = 'Nombre y apellido son requeridos.';
    err.style.display = 'flex';
    return;
  }

  const btn = document.getElementById('btn-guardar');
  btn.disabled = true;
  try {
    if (id) {
      await api.put(`/clientes/${id}`, body);
      toast('Cliente actualizado.', 'success');
    } else {
      await api.post('/clientes', body);
      toast('Cliente creado.', 'success');
    }
    closeModal('modal-cliente');
    await cargarClientes();
  } catch (e) {
    err.textContent   = e.message;
    err.style.display = 'flex';
  } finally {
    btn.disabled = false;
  }
}

async function eliminarCliente(id) {
  const c = clientes.find(x => x.id_cliente === id);
  const nombre = c ? `${c.nombre} ${c.apellido}` : id;
  if (!confirm(`¿Eliminar al cliente "${nombre}"?\nSolo es posible si no tiene ventas asociadas.`)) return;
  try {
    await api.delete(`/clientes/${id}`);
    toast('Cliente eliminado.', 'info');
    await cargarClientes();
  } catch (err) { toast(err.message, 'error'); }
}

cargarClientes();
