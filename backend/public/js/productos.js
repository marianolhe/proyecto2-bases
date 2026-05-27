/* productos.js */
let productos = [];

async function init() {
  if (!(await requireAuth())) return;
  renderUserInfo();
  applyRolUI();
  // ocultar botón "Nuevo Producto" para roles sin permiso
  if (!hasRol('admin', 'supervisor')) {
    const btn = document.querySelector('.topbar .btn-primary');
    if (btn) btn.style.display = 'none';
  }
  await Promise.all([cargarCategorias(), cargarProveedores()]);
  await cargarProductos();
}

async function cargarProductos() {
  try {
    productos = await api.get('/productos');
    renderTabla(productos);
    poblarFiltroCategoria();
    document.getElementById('total-count').textContent = `${productos.length} productos`;
  } catch (err) { toast(err.message, 'error'); }
}

async function cargarCategorias() {
  try {
    const cats = await api.get('/categorias');
    const sel = document.getElementById('prod-categoria');
    sel.innerHTML = '<option value="">Seleccionar...</option>' +
      cats.map(c => `<option value="${c.id_categoria}">${c.nombre}</option>`).join('');
  } catch (_) {}
}

async function cargarProveedores() {
  try {
    const provs = await api.get('/proveedores');
    const sel = document.getElementById('prod-proveedor');
    sel.innerHTML = '<option value="">Seleccionar...</option>' +
      provs.map(p => `<option value="${p.id_proveedor}">${p.nombre}</option>`).join('');
  } catch (_) {}
}

function poblarFiltroCategoria() {
  const cats = [...new Set(productos.map(p => p.categoria))].sort();
  const sel = document.getElementById('fil-categoria');
  sel.innerHTML = '<option value="">Todas las categorías</option>' +
    cats.map(c => `<option value="${c}">${c}</option>`).join('');
}

function renderTabla(lista) {
  const tbody = document.getElementById('body-productos');
  if (!lista.length) {
    tbody.innerHTML = '<tr><td colspan="9" class="empty-state"><p>Sin productos encontrados</p></td></tr>';
    return;
  }
  tbody.innerHTML = lista.map(p => `
    <tr>
      <td>${p.id_producto}</td>
      <td>
        <strong>${p.nombre}</strong>
        ${p.descripcion ? `<br><small class="text-muted">${p.descripcion.substring(0,50)}</small>` : ''}
      </td>
      <td><span class="badge badge-info">${p.categoria}</span></td>
      <td class="text-muted">${p.proveedor}</td>
      <td><strong>${formatQ(p.precio_unitario)}</strong></td>
      <td>
        <span class="badge ${p.stock < p.stock_minimo ? 'badge-danger' : 'badge-success'}">
          ${p.stock} ${p.unidad_medida}
        </span>
      </td>
      <td class="text-muted">${p.stock_minimo}</td>
      <td>
        <span class="badge ${p.activo ? 'badge-success' : 'badge-warning'}">
          ${p.activo ? 'Activo' : 'Inactivo'}
        </span>
      </td>
      <td>
        <button class="btn btn-outline btn-sm btn-icon" onclick="editarProducto(${p.id_producto})" title="Editar">✏️</button>
        <button class="btn btn-danger btn-sm btn-icon"  onclick="eliminarProducto(${p.id_producto})" title="Desactivar">🗑️</button>
      </td>
    </tr>`).join('');
}

function filtrar() {
  const q   = document.getElementById('buscar').value.toLowerCase();
  const cat = document.getElementById('fil-categoria').value;
  const filtrado = productos.filter(p =>
    (!q   || p.nombre.toLowerCase().includes(q) || (p.descripcion || '').toLowerCase().includes(q)) &&
    (!cat || p.categoria === cat)
  );
  renderTabla(filtrado);
}

function abrirModalNuevo() {
  document.getElementById('modal-titulo').textContent = 'Nuevo Producto';
  document.getElementById('prod-id').value          = '';
  document.getElementById('prod-nombre').value      = '';
  document.getElementById('prod-descripcion').value = '';
  document.getElementById('prod-precio').value      = '';
  document.getElementById('prod-stock').value       = '0';
  document.getElementById('prod-stock-min').value   = '5';
  document.getElementById('prod-categoria').value   = '';
  document.getElementById('prod-proveedor').value   = '';
  document.getElementById('prod-unidad').value      = 'unidad';
  document.getElementById('prod-activo').checked    = true;
  document.getElementById('form-error').style.display = 'none';
  openModal('modal-producto');
}

async function editarProducto(id) {
  try {
    const p = await api.get(`/productos/${id}`);
    document.getElementById('modal-titulo').textContent   = 'Editar Producto';
    document.getElementById('prod-id').value              = p.id_producto;
    document.getElementById('prod-nombre').value          = p.nombre;
    document.getElementById('prod-descripcion').value     = p.descripcion || '';
    document.getElementById('prod-precio').value          = p.precio_unitario;
    document.getElementById('prod-stock').value           = p.stock;
    document.getElementById('prod-stock-min').value       = p.stock_minimo;
    document.getElementById('prod-categoria').value       = p.id_categoria;
    document.getElementById('prod-proveedor').value       = p.id_proveedor;
    document.getElementById('prod-unidad').value          = p.unidad_medida;
    document.getElementById('prod-activo').checked        = p.activo;
    document.getElementById('form-error').style.display  = 'none';
    openModal('modal-producto');
  } catch (err) { toast(err.message, 'error'); }
}

async function guardarProducto() {
  const id = document.getElementById('prod-id').value;
  const err = document.getElementById('form-error');
  err.style.display = 'none';

  const body = {
    nombre:          document.getElementById('prod-nombre').value.trim(),
    descripcion:     document.getElementById('prod-descripcion').value.trim() || null,
    precio_unitario: parseFloat(document.getElementById('prod-precio').value),
    stock:           parseInt(document.getElementById('prod-stock').value),
    stock_minimo:    parseInt(document.getElementById('prod-stock-min').value),
    unidad_medida:   document.getElementById('prod-unidad').value,
    id_categoria:    parseInt(document.getElementById('prod-categoria').value),
    id_proveedor:    parseInt(document.getElementById('prod-proveedor').value),
    activo:          document.getElementById('prod-activo').checked,
  };

  if (!body.nombre)        { err.textContent = 'El nombre es requerido.';             err.style.display = 'flex'; return; }
  if (!body.precio_unitario || body.precio_unitario < 0) { err.textContent = 'Ingresa un precio válido.'; err.style.display = 'flex'; return; }
  if (!body.id_categoria)  { err.textContent = 'Selecciona una categoría.';           err.style.display = 'flex'; return; }
  if (!body.id_proveedor)  { err.textContent = 'Selecciona un proveedor.';            err.style.display = 'flex'; return; }

  const btn = document.getElementById('btn-guardar');
  btn.disabled = true;
  try {
    if (id) {
      await api.put(`/productos/${id}`, body);
      toast('Producto actualizado correctamente.', 'success');
    } else {
      await api.post('/productos', body);
      toast('Producto creado correctamente.', 'success');
    }
    closeModal('modal-producto');
    await cargarProductos();
  } catch (e) {
    err.textContent = e.message;
    err.style.display = 'flex';
  } finally {
    btn.disabled = false;
  }
}

async function eliminarProducto(id) {
  const p = productos.find(x => x.id_producto === id);
  const nombre = p ? p.nombre : id;
  if (!confirm(`¿Desactivar el producto "${nombre}"?`)) return;
  try {
    await api.delete(`/productos/${id}`);
    toast('Producto desactivado.', 'info');
    await cargarProductos();
  } catch (err) { toast(err.message, 'error'); }
}

init();
