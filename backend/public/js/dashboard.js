/* dashboard.js */

async function loadDashboard() {
  try {
    const [stockBajo, ventas, clientes] = await Promise.all([
      api.get('/reportes/stock-bajo'),
      api.get('/reportes/ventas'),
      api.get('/clientes')
    ]);

    // Stats
    const hoy = new Date().toLocaleDateString('es-GT');
    const ventasHoy = ventas.filter(v =>
      new Date(v.fecha).toLocaleDateString('es-GT') === hoy && v.estado === 'completada'
    );
    const ingresosTotales = ventas
      .filter(v => v.estado === 'completada')
      .reduce((s, v) => s + parseFloat(v.total), 0);

    document.getElementById('stat-ventas').textContent   = ventasHoy.length;
    document.getElementById('stat-ingresos').textContent = formatQ(ingresosTotales);
    document.getElementById('stat-stock').textContent    = stockBajo.length;
    document.getElementById('stat-clientes').textContent = clientes.length;

    // Tabla stock bajo
    const tbody = document.getElementById('body-stock');
    if (!stockBajo.length) {
      tbody.innerHTML = '<tr><td colspan="7" class="empty-state"><p>✅ Todos los productos tienen stock suficiente</p></td></tr>';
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
  } catch (err) {
    toast(err.message, 'error');
  }
}

(async () => {
  if (!(await requireAuth())) return;
  renderUserInfo();
  document.getElementById('topbar-date').textContent = new Date().toLocaleDateString('es-GT', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
  });
  loadDashboard();
})();
