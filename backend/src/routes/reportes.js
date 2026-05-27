const router   = require('express').Router();
const pool     = require('../db');
const auth     = require('../middleware/auth');
const checkRol = require('../middleware/checkRol');

const SOLO_ADMIN_SUP = ['admin', 'supervisor'];

// historial de ventas con filtros opcionales
router.get('/ventas', auth, checkRol(...SOLO_ADMIN_SUP), async (req, res) => {
  try {
    const { desde, hasta, estado } = req.query;
    let query  = 'SELECT * FROM vw_reporte_ventas WHERE 1=1';
    const vals = [];

    if (desde)  { vals.push(desde);  query += ` AND fecha::date >= $${vals.length}::date`; }
    if (hasta)  { vals.push(hasta);  query += ` AND fecha::date <= $${vals.length}::date`; }
    if (estado) { vals.push(estado); query += ` AND estado = $${vals.length}`; }

    query += ' ORDER BY fecha DESC';

    const r = await pool.query(query, vals);
    res.json(r.rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// top 10 clientes por monto total
router.get('/top-clientes', auth, checkRol(...SOLO_ADMIN_SUP), async (_req, res) => {
  try {
    const r = await pool.query(
      `WITH resumen_clientes AS (
         SELECT c.id_cliente,
                c.nombre || ' ' || c.apellido  AS cliente,
                c.email,
                COUNT(v.id_venta)              AS total_ventas,
                SUM(v.total)                   AS monto_total,
                MAX(v.fecha)                   AS ultima_compra
         FROM   cliente c
         LEFT JOIN venta v ON c.id_cliente = v.id_cliente
                          AND v.estado     = 'completada'
         GROUP BY c.id_cliente, cliente, c.email
       )
       SELECT *,
              RANK() OVER (ORDER BY monto_total DESC NULLS LAST) AS ranking
       FROM   resumen_clientes
       WHERE  total_ventas > 0
       ORDER  BY monto_total DESC
       LIMIT  10`
    );
    res.json(r.rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ventas por empleado, min_ventas filtra los que tienen poca actividad
router.get('/ventas-por-empleado', auth, checkRol(...SOLO_ADMIN_SUP), async (req, res) => {
  try {
    const minVentas = parseInt(req.query.min_ventas) || 1;
    const r = await pool.query(
      `SELECT e.id_empleado,
              e.nombre || ' ' || e.apellido  AS empleado,
              e.cargo,
              COUNT(v.id_venta)              AS total_ventas,
              SUM(v.total)                   AS monto_total,
              AVG(v.total)                   AS promedio_venta,
              MAX(v.total)                   AS venta_maxima,
              MIN(v.total)                   AS venta_minima
       FROM   empleado e
       JOIN   venta    v ON e.id_empleado = v.id_empleado
                        AND v.estado      = 'completada'
       GROUP  BY e.id_empleado, empleado, e.cargo
       HAVING COUNT(v.id_venta) >= $1
       ORDER  BY monto_total DESC`,
      [minVentas]
    );
    res.json(r.rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.get('/stock-bajo', auth, checkRol(...SOLO_ADMIN_SUP), async (_req, res) => {
  try {
    const r = await pool.query('SELECT * FROM vw_stock_bajo');
    res.json(r.rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.get('/top-productos', auth, checkRol(...SOLO_ADMIN_SUP), async (_req, res) => {
  try {
    const r = await pool.query('SELECT * FROM vw_top_productos ORDER BY veces_vendido DESC LIMIT 15');
    res.json(r.rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// productos con stock menor al promedio general
router.get('/productos-bajo-promedio', auth, checkRol(...SOLO_ADMIN_SUP), async (_req, res) => {
  try {
    const r = await pool.query(
      `SELECT p.id_producto,
              p.nombre            AS producto,
              cat.nombre          AS categoria,
              p.stock             AS stock_actual,
              promedios.avg_stock AS stock_promedio,
              p.precio_unitario
       FROM   producto p
       JOIN   categoria cat ON p.id_categoria = cat.id_categoria
       JOIN   (
                SELECT AVG(stock) AS avg_stock
                FROM   producto
                WHERE  activo = TRUE
              ) AS promedios ON TRUE
       WHERE  p.stock < promedios.avg_stock
         AND  p.activo = TRUE
       ORDER  BY p.stock ASC`
    );
    res.json(r.rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.get('/resumen-mensual', auth, checkRol(...SOLO_ADMIN_SUP), async (_req, res) => {
  try {
    const r = await pool.query(
      `SELECT TO_CHAR(DATE_TRUNC('month', fecha), 'YYYY-MM') AS mes,
              COUNT(*)        AS total_ventas,
              SUM(total)      AS ingresos,
              AVG(total)      AS ticket_promedio,
              MAX(total)      AS venta_maxima
       FROM   venta
       WHERE  estado = 'completada'
       GROUP  BY DATE_TRUNC('month', fecha)
       ORDER  BY DATE_TRUNC('month', fecha) DESC`
    );
    res.json(r.rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.get('/exportar-csv', auth, checkRol(...SOLO_ADMIN_SUP), async (_req, res) => {
  try {
    const r = await pool.query(
      'SELECT * FROM vw_reporte_ventas ORDER BY fecha DESC'
    );
    const rows = r.rows;
    if (!rows.length) return res.status(404).json({ error: 'Sin datos para exportar.' });

    const headers = Object.keys(rows[0]).join(',');
    const lines   = rows.map(row =>
      Object.values(row).map(v => `"${v !== null ? v : ''}"`).join(',')
    );
    const csv = [headers, ...lines].join('\n');

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="reporte-ventas.csv"');
    res.send(csv);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.get('/exportar-pdf', auth, checkRol(...SOLO_ADMIN_SUP), async (_req, res) => {
  try {
    const r = await pool.query(
      'SELECT * FROM vw_reporte_ventas ORDER BY fecha DESC LIMIT 100'
    );
    const PDFDocument = require('pdfkit');
    const doc = new PDFDocument({ margin: 40, size: 'A4' });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename="reporte-ventas.pdf"');
    doc.pipe(res);

    doc.fontSize(18).font('Helvetica-Bold')
       .text('Reporte de Ventas — Tienda', { align: 'center' });
    doc.fontSize(10).font('Helvetica')
       .text(`Generado: ${new Date().toLocaleString('es-GT')}`, { align: 'center' });
    doc.moveDown();

    doc.moveTo(40, doc.y).lineTo(555, doc.y).stroke();
    doc.moveDown(0.5);

    doc.font('Helvetica-Bold').fontSize(9);
    const col = [40, 110, 220, 340, 430, 500];
    doc.text('Factura',  col[0], doc.y, { width: 65 });
    doc.text('Fecha',    col[1], doc.y - doc.currentLineHeight(), { width: 105 });
    doc.text('Cliente',  col[2], doc.y - doc.currentLineHeight(), { width: 115 });
    doc.text('Empleado', col[3], doc.y - doc.currentLineHeight(), { width: 85 });
    doc.text('Total',    col[4], doc.y - doc.currentLineHeight(), { width: 60 });
    doc.text('Estado',   col[5], doc.y - doc.currentLineHeight(), { width: 55 });
    doc.moveDown(0.3);
    doc.moveTo(40, doc.y).lineTo(555, doc.y).stroke();
    doc.moveDown(0.3);

    doc.font('Helvetica').fontSize(8);
    let totalGeneral = 0;
    for (const row of r.rows) {
      if (doc.y > 750) { doc.addPage(); }
      const y = doc.y;
      const fecha = new Date(row.fecha).toLocaleDateString('es-GT');
      doc.text(row.numero_factura,    col[0], y, { width: 65 });
      doc.text(fecha,                 col[1], y, { width: 105 });
      doc.text(String(row.cliente).substring(0, 18), col[2], y, { width: 115 });
      doc.text(String(row.empleado).substring(0, 14), col[3], y, { width: 85 });
      doc.text(`Q ${parseFloat(row.total).toFixed(2)}`, col[4], y, { width: 60 });
      doc.text(row.estado,            col[5], y, { width: 55 });
      doc.moveDown(0.6);
      totalGeneral += parseFloat(row.total) || 0;
    }

    doc.moveDown();
    doc.moveTo(40, doc.y).lineTo(555, doc.y).stroke();
    doc.moveDown(0.3);
    doc.font('Helvetica-Bold').fontSize(10)
       .text(`Total general: Q ${totalGeneral.toFixed(2)}`, { align: 'right' });

    doc.end();
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
