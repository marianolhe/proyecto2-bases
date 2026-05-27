/* ventas.js */
let ventas = [];
let productos = [];
let itemCount = 0;

async function init() {
  if (!(await requireAuth())) return;
  renderUserInfo();
  applyRolUI();

  const puedeCrear = hasRol('admin', 'supervisor', 'cajero');

  if (!puedeCrear) {
    const btn = document.querySelector('.topbar .btn-primary');
    if (btn) btn.style.display = 'none';
    // solo cargar la lista, sin los selectores (evita error 403 en /empleados)
    await cargarVentas();
  } else {
    await Promise.all([cargarVentas(), cargarSelectores()]);
  }
}

async function cargarVentas() {
  try {
    ventas = await api.get('/ventas');
    renderTabla(ventas);
  } catch (err) { toast(err.message, 'error'); }
}

async function cargarSelectores() {
  try {
    const [clientes, empleados, prods] = await Promise.all([
      api.get('/clientes'),
      api.get('/empleados'),
      api.get('/productos'),
    ]);
    productos = prods.filter(p => p.activo && p.stock > 0);

    const selCli = document.getElementById('venta-cliente');
    selCli.innerHTML = '<option value="">Seleccionar cliente...</option>' +
      clientes.map(c => `<option value="${c.id_cliente}">${c.nombre} ${c.apellido}</option>`).join('');

    const user = getUser();
    const selEmp = document.getElementById('venta-empleado');
    selEmp.innerHTML = '<option value="">Seleccionar empleado...</option>' +
      empleados.map(e =>
        `<option value="${e.id_empleado}" ${e.id_empleado == user?.id_empleado ? 'selected' : ''}>
          ${e.nombre} ${e.apellido} (${e.cargo})
        </option>`
      ).join('');
  } catch (err) { toast(err.message, 'error'); }
}

function renderTabla(lista) {
  const tbody = document.getElementById('body-ventas');
  if (!lista.length) {
    tbody.innerHTML = '<tr><td colspan="7" class="empty-state"><p>Sin ventas registradas</p></td></tr>';
    return;
  }
  tbody.innerHTML = lista.map(v => `
    <tr>
      <td><strong>${v.numero_factura}</strong></td>
      <td>${formatDate(v.fecha)}</td>
      <td>${v.cliente}</td>
      <td class="text-muted">${v.empleado}</td>
      <td><strong>${formatQ(v.total)}</strong></td>
      <td><span class="badge ${v.estado === 'completada' ? 'badge-success' : 'badge-danger'}">${v.estado}</span></td>
      <td>
        <button class="btn btn-outline btn-sm" onclick="verDetalle(${v.id_venta})">🔍 Ver</button>
        ${v.estado === 'completada'
          ? `<button class="btn btn-warning btn-sm" onclick="anularVenta(${v.id_venta}, '${v.numero_factura}')">✕ Anular</button>`
          : ''}
      </td>
    </tr>`).join('');
}

function filtrar() {
  const q      = document.getElementById('buscar').value.toLowerCase();
  const estado = document.getElementById('fil-estado').value;
  renderTabla(ventas.filter(v =>
    (!q      || v.numero_factura.toLowerCase().includes(q) || v.cliente.toLowerCase().includes(q)) &&
    (!estado || v.estado === estado)
  ));
}

// ── Items builder ─────────────────────────────────────────────
function agregarItem() {
  itemCount++;
  const id = `item-${itemCount}`;
  const row = document.createElement('tr');
  row.id = id;
  row.innerHTML = `
    <td>
      <select class="item-prod" onchange="actualizarSubtotal('${id}')">
        <option value="">Seleccionar...</option>
        ${productos.map(p =>
          `<option value="${p.id_producto}" data-precio="${p.precio_unitario}" data-stock="${p.stock}">
            ${p.nombre} (stock: ${p.stock})
          </option>`
        ).join('')}
      </select>
    </td>
    <td><input type="number" class="item-cant" min="1" value="1" style="width:70px"
         oninput="actualizarSubtotal('${id}')"></td>
    <td class="item-precio text-muted">Q 0.00</td>
    <td class="item-subtotal"><strong>Q 0.00</strong></td>
    <td><button class="btn btn-danger btn-sm btn-icon" onclick="document.getElementById('${id}').remove(); calcularTotal()">✕</button></td>
  `;
  document.getElementById('items-body').appendChild(row);
}

function actualizarSubtotal(rowId) {
  const row    = document.getElementById(rowId);
  const sel    = row.querySelector('.item-prod');
  const cant   = parseInt(row.querySelector('.item-cant').value) || 0;
  const opt    = sel.options[sel.selectedIndex];
  const precio = parseFloat(opt?.dataset?.precio || 0);
  row.querySelector('.item-precio').textContent    = formatQ(precio);
  row.querySelector('.item-subtotal').innerHTML    = `<strong>${formatQ(precio * cant)}</strong>`;
  calcularTotal();
}

function calcularTotal() {
  let total = 0;
  document.querySelectorAll('#items-body tr').forEach(row => {
    const sel    = row.querySelector('.item-prod');
    const cant   = parseInt(row.querySelector('.item-cant')?.value) || 0;
    const opt    = sel?.options[sel.selectedIndex];
    const precio = parseFloat(opt?.dataset?.precio || 0);
    total += precio * cant;
  });
  document.getElementById('total-display').textContent = formatQ(total);
}

async function registrarVenta() {
  const errEl  = document.getElementById('venta-error');
  const succEl = document.getElementById('venta-success');
  errEl.style.display  = 'none';
  succEl.style.display = 'none';

  const idCliente  = parseInt(document.getElementById('venta-cliente').value);
  const idEmpleado = parseInt(document.getElementById('venta-empleado').value);

  if (!idCliente)  { errEl.textContent = 'Selecciona un cliente.';  errEl.style.display = 'flex'; return; }
  if (!idEmpleado) { errEl.textContent = 'Selecciona un empleado.'; errEl.style.display = 'flex'; return; }

  const items = [];
  let valido  = true;
  document.querySelectorAll('#items-body tr').forEach(row => {
    const sel     = row.querySelector('.item-prod');
    const cant    = parseInt(row.querySelector('.item-cant')?.value);
    const id      = parseInt(sel?.value);
    const opt     = sel?.options[sel.selectedIndex];
    const stock   = parseInt(opt?.dataset?.stock || 0);
    if (!id || !cant || cant < 1) { valido = false; return; }
    if (cant > stock) {
      errEl.textContent   = `Cantidad solicitada (${cant}) supera el stock disponible (${stock}) para "${sel.options[sel.selectedIndex].text.split(' (')[0]}".`;
      errEl.style.display = 'flex';
      valido = false;
    }
    items.push({ id_producto: id, cantidad: cant });
  });

  if (!valido) return;
  if (!items.length) { errEl.textContent = 'Agrega al menos un producto.'; errEl.style.display = 'flex'; return; }

  const btn = document.getElementById('btn-registrar');
  btn.disabled = true;
  btn.textContent = 'Registrando...';

  try {
    const res = await api.post('/ventas', { id_cliente: idCliente, id_empleado: idEmpleado, items });
    succEl.textContent   = `✅ ${res.message}`;
    succEl.style.display = 'flex';
    toast(res.message, 'success');
    await cargarVentas();
    await cargarSelectores(); // actualiza stock en dropdowns

    // Limpiar formulario después de 1.5s
    setTimeout(() => {
      closeModal('modal-nueva-venta');
      document.getElementById('items-body').innerHTML = '';
      itemCount = 0;
      document.getElementById('total-display').textContent = 'Q 0.00';
      errEl.style.display  = 'none';
      succEl.style.display = 'none';
    }, 1500);
  } catch (err) {
    errEl.innerHTML = `<div>
      <strong>⚠️ Transacción revertida (ROLLBACK)</strong><br>
      ${err.message}
    </div>`;
    errEl.style.display = 'flex';
  } finally {
    btn.disabled = false;
    btn.textContent = '✓ Registrar Venta';
  }
}

async function verDetalle(id) {
  openModal('modal-detalle');
  const body = document.getElementById('detalle-body');
  body.innerHTML = '<div class="loading">Cargando detalle...</div>';
  try {
    const v = await api.get(`/ventas/${id}`);
    document.getElementById('detalle-titulo').textContent = `Detalle — ${v.numero_factura}`;
    body.innerHTML = `
      <div class="form-row" style="margin-bottom:12px">
        <div><small class="text-muted">FACTURA</small><br><strong>${v.numero_factura}</strong></div>
        <div><small class="text-muted">FECHA</small><br>${formatDate(v.fecha)}</div>
        <div><small class="text-muted">ESTADO</small><br>
          <span class="badge ${v.estado==='completada'?'badge-success':'badge-danger'}">${v.estado}</span>
        </div>
      </div>
      <div class="form-row" style="margin-bottom:16px">
        <div><small class="text-muted">CLIENTE</small><br>${v.cliente}<br><small>${v.nit_cliente||''}</small></div>
        <div><small class="text-muted">EMPLEADO</small><br>${v.empleado} <small class="text-muted">(${v.cargo})</small></div>
      </div>
      <table style="width:100%; border-collapse:collapse">
        <thead>
          <tr style="background:#f8fafc">
            <th style="padding:8px; text-align:left; font-size:11px">Producto</th>
            <th style="padding:8px; text-align:right; font-size:11px">Cant.</th>
            <th style="padding:8px; text-align:right; font-size:11px">Precio unit.</th>
            <th style="padding:8px; text-align:right; font-size:11px">Subtotal</th>
          </tr>
        </thead>
        <tbody>
          ${v.detalle.map(d => `
            <tr style="border-bottom:1px solid #e2e8f0">
              <td style="padding:8px">${d.producto} <small class="text-muted">(${d.unidad_medida})</small></td>
              <td style="padding:8px; text-align:right">${d.cantidad}</td>
              <td style="padding:8px; text-align:right">${formatQ(d.precio_unitario)}</td>
              <td style="padding:8px; text-align:right"><strong>${formatQ(d.subtotal)}</strong></td>
            </tr>`).join('')}
        </tbody>
      </table>
      <div style="text-align:right; margin-top:12px; font-size:16px; font-weight:700">
        Total: ${formatQ(v.total)}
      </div>`;
  } catch (err) { body.innerHTML = `<div class="alert alert-danger">${err.message}</div>`; }
}

async function anularVenta(id, factura) {
  if (!confirm(`¿Anular la venta ${factura}?\nSe restaurará el stock de todos los productos.`)) return;
  try {
    const r = await api.put(`/ventas/${id}/anular`);
    toast(r.message, 'success');
    await cargarVentas();
    await cargarSelectores();
  } catch (err) { toast(err.message, 'error'); }
}

init();
