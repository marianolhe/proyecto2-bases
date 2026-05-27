/* dashboard.js */

async function loadDashboard() {
  const user = getUser();
  const esAdminSup = hasRol('admin', 'supervisor');

  try {
    // todos los roles pueden ver la lista de clientes (para el contador)
    const clientesP = api.get('/clientes').catch(() => []);
    // ventas solo admin/supervisor
    const ventasP   = esAdminSup ? api.get('/reportes/ventas').catch(() => [])      : Promise.resolve([]);
    const stockP    = esAdminSup ? api.get('/reportes/stock-bajo').catch(() => [])   : Promise.resolve([]);
    // cajero puede ver sus propias ventas
    const ventasCajP = (!esAdminSup && hasRol('cajero')) ? api.get('/ventas').catch(() => []) : Promise.resolve([]);

    const [stockBajo, ventas, clientes, ventasCaj] = await Promise.all([stockP, ventasP, clientesP, ventasCajP]);

    const ventasData = esAdminSup ? ventas : ventasCaj;
    const hoy        = new Date().toISOString().split('T')[0];
    const ventasHoy  = ventasData.filter(v =>
      new Date(v.fecha).toISOString().split('T')[0] === hoy && v.estado === 'completada'
    );
    const ingresosTotales = ventasData
      .filter(v => v.estado === 'completada')
      .reduce((s, v) => s + parseFloat(v.total), 0);

    document.getElementById('stat-ventas').textContent   = ventasHoy.length;
    document.getElementById('stat-ingresos').textContent = formatQ(ingresosTotales);
    document.getElementById('stat-clientes').textContent = clientes.length;

    if (esAdminSup) {
      document.getElementById('stat-stock').textContent = stockBajo.length;
      const tbody = document.getElementById('body-stock');
      if (!stockBajo.length) {
        tbody.innerHTML = '<tr><td colspan="7" class="empty-state"><p>Todos los productos tienen stock suficiente</p></td></tr>';
        return;
      }
      tbody.innerHTML = stockBajo.map(p => `
        <tr>
          <td><strong>${p.producto}</strong></td>
          <td>${p.categoria}</td>
          <td>${p.proveedor}</td>
          <td><span class="badge badge-danger">${p.stock_actual}</span></td>
          <td>${p.stock_minimo}</td>
          <td><strong style="color:var(--danger)">${p.faltante}</strong></td>
          <td>${formatQ(p.precio_unitario)}</td>
        </tr>`).join('');
    } else {
      document.getElementById('stat-stock').textContent = '—';
      const tbody = document.getElementById('body-stock');
      tbody.innerHTML = `<tr><td colspan="7" class="empty-state"><p>Esta vista solo está disponible para administradores y supervisores.</p></td></tr>`;
    }
  } catch (err) {
    toast(err.message, 'error');
  }
}

(async () => {
  if (!(await requireAuth())) return;
  renderUserInfo();
  applyRolUI();
  document.getElementById('topbar-date').textContent = new Date().toLocaleDateString('es-GT', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
  });
  loadDashboard();
})();
