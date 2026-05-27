/* reportes.js */
// Verificar sesión y luego arrancar
(async () => {
  if (!(await requireRol('admin', 'supervisor'))) return;
  renderUserInfo();
  applyRolUI();
  initTabs('#reporte-tabs');
  cargarVentas();
})();

// Cargar cada reporte al hacer click en la tab correspondiente
document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const tab = btn.dataset.tab;
    if      (tab === 'tab-ventas')       cargarVentas();
    else if (tab === 'tab-top-clientes') cargarTopClientes();
    else if (tab === 'tab-empleados')    cargarEmpleados();
    else if (tab === 'tab-top-prods')    cargarTopProductos();
    else if (tab === 'tab-bajo-promedio')cargarBajoPromedio();
    else if (tab === 'tab-mensual')      cargarMensual();
  });
});

// ── TAB 1: Ventas (VIEW) ──────────────────────────────────────
async function cargarVentas() {
  const tbody = document.getElementById('body-ventas-rep');
  tbody.innerHTML = '<tr><td colspan="9" class="loading">Cargando...</td></tr>';
  try {
    const params = new URLSearchParams();
    const desde  = document.getElementById('f-desde')?.value;
    const hasta  = document.getElementById('f-hasta')?.value;
    const estado = document.getElementById('f-estado')?.value;
    if (desde)  params.append('desde', desde);
    if (hasta)  params.append('hasta', hasta);
    if (estado) params.append('estado', estado);

    const data = await api.get(`/reportes/ventas?${params}`);
    if (!data.length) {
      tbody.innerHTML = '<tr><td colspan="9" class="empty-state"><p>Sin ventas en el período</p></td></tr>';
      return;
    }
    tbody.innerHTML = data.map(v => `
      <tr>
        <td><strong>${v.numero_factura}</strong></td>
        <td>${formatDate(v.fecha)}</td>
        <td>${v.cliente}</td>
        <td>${v.empleado}</td>
        <td class="text-muted">${v.cargo}</td>
        <td class="text-right">${v.total_items}</td>
        <td class="text-right">${v.total_unidades}</td>
        <td><strong>${formatQ(v.total)}</strong></td>
        <td><span class="badge ${v.estado==='completada'?'badge-success':'badge-danger'}">${v.estado}</span></td>
      </tr>`).join('');
  } catch (err) { toast(err.message, 'error'); }
}

// ── TAB 2: Top Clientes (CTE) ─────────────────────────────────
async function cargarTopClientes() {
  const tbody = document.getElementById('body-top-clientes');
  tbody.innerHTML = '<tr><td colspan="6" class="loading">Cargando...</td></tr>';
  try {
    const data = await api.get('/reportes/top-clientes');
    tbody.innerHTML = data.map(c => `
      <tr>
        <td><strong>#${c.ranking}</strong></td>
        <td><strong>${c.cliente}</strong></td>
        <td class="text-muted">${c.email || '—'}</td>
        <td class="text-right">${c.total_ventas}</td>
        <td><strong style="color:var(--success)">${formatQ(c.monto_total)}</strong></td>
        <td class="text-muted">${c.ultima_compra ? formatDate(c.ultima_compra) : '—'}</td>
      </tr>`).join('');
  } catch (err) { toast(err.message, 'error'); }
}

// ── TAB 3: Ventas por Empleado (GROUP BY + HAVING) ───────────
async function cargarEmpleados() {
  const tbody    = document.getElementById('body-empleados');
  const minVentas= document.getElementById('min-ventas')?.value || 1;
  tbody.innerHTML = '<tr><td colspan="7" class="loading">Cargando...</td></tr>';
  try {
    const data = await api.get(`/reportes/ventas-por-empleado?min_ventas=${minVentas}`);
    if (!data.length) {
      tbody.innerHTML = '<tr><td colspan="7" class="empty-state"><p>Sin datos con ese filtro</p></td></tr>';
      return;
    }
    tbody.innerHTML = data.map(e => `
      <tr>
        <td><strong>${e.empleado}</strong></td>
        <td class="text-muted">${e.cargo}</td>
        <td class="text-right">${e.total_ventas}</td>
        <td><strong>${formatQ(e.monto_total)}</strong></td>
        <td class="text-muted">${formatQ(e.promedio_venta)}</td>
        <td class="text-muted">${formatQ(e.venta_maxima)}</td>
        <td class="text-muted">${formatQ(e.venta_minima)}</td>
      </tr>`).join('');
  } catch (err) { toast(err.message, 'error'); }
}

// ── TAB 4: Top Productos (VIEW) ───────────────────────────────
async function cargarTopProductos() {
  const tbody = document.getElementById('body-top-prods');
  tbody.innerHTML = '<tr><td colspan="6" class="loading">Cargando...</td></tr>';
  try {
    const data = await api.get('/reportes/top-productos');
    tbody.innerHTML = data.map((p, i) => `
      <tr>
        <td><strong>${i + 1}</strong></td>
        <td><strong>${p.producto}</strong></td>
        <td><span class="badge badge-info">${p.categoria}</span></td>
        <td class="text-right">${p.unidades_vendidas}</td>
        <td><strong style="color:var(--success)">${formatQ(p.ingresos_totales)}</strong></td>
        <td class="text-right">${p.veces_vendido}</td>
      </tr>`).join('');
  } catch (err) { toast(err.message, 'error'); }
}

// ── TAB 5: Bajo Promedio (Subquery en FROM) ───────────────────
async function cargarBajoPromedio() {
  const tbody = document.getElementById('body-bajo-promedio');
  tbody.innerHTML = '<tr><td colspan="5" class="loading">Cargando...</td></tr>';
  try {
    const data = await api.get('/reportes/productos-bajo-promedio');
    if (!data.length) {
      tbody.innerHTML = '<tr><td colspan="5" class="empty-state"><p>Todos los productos superan el promedio</p></td></tr>';
      return;
    }
    tbody.innerHTML = data.map(p => `
      <tr>
        <td><strong>${p.producto}</strong></td>
        <td><span class="badge badge-info">${p.categoria}</span></td>
        <td><span class="badge badge-warning">${p.stock_actual}</span></td>
        <td class="text-muted">${parseFloat(p.stock_promedio).toFixed(1)}</td>
        <td>${formatQ(p.precio_unitario)}</td>
      </tr>`).join('');
  } catch (err) { toast(err.message, 'error'); }
}

// ── TAB 6: Resumen Mensual ────────────────────────────────────
async function cargarMensual() {
  const tbody = document.getElementById('body-mensual');
  tbody.innerHTML = '<tr><td colspan="5" class="loading">Cargando...</td></tr>';
  try {
    const data = await api.get('/reportes/resumen-mensual');
    tbody.innerHTML = data.map(m => `
      <tr>
        <td><strong>${m.mes}</strong></td>
        <td class="text-right">${m.total_ventas}</td>
        <td><strong>${formatQ(m.ingresos)}</strong></td>
        <td class="text-muted">${formatQ(m.ticket_promedio)}</td>
        <td class="text-muted">${formatQ(m.venta_maxima)}</td>
      </tr>`).join('');
  } catch (err) { toast(err.message, 'error'); }
}

// ── Exportar CSV ──────────────────────────────────────────────
async function exportarCSV() {
  try {
    toast('Generando CSV...', 'info');
    const res = await apiFetch('/reportes/exportar-csv');
    const blob = await res.blob();
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href = url; a.download = 'reporte-ventas.csv';
    a.click();
    URL.revokeObjectURL(url);
    toast('CSV descargado correctamente.', 'success');
  } catch (err) { toast(err.message, 'error'); }
}

// ── Exportar PDF ──────────────────────────────────────────────
async function exportarPDF() {
  try {
    toast('Generando PDF...', 'info');
    const res = await apiFetch('/reportes/exportar-pdf');
    const blob = await res.blob();
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href = url; a.download = 'reporte-ventas.pdf';
    a.click();
    URL.revokeObjectURL(url);
    toast('PDF descargado correctamente.', 'success');
  } catch (err) { toast(err.message, 'error'); }
}
