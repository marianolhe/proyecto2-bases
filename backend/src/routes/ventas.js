const router   = require('express').Router();
const pool     = require('../db');
const auth     = require('../middleware/auth');
const checkRol = require('../middleware/checkRol');

const PUEDE_VER    = ['admin', 'supervisor', 'cajero', 'consulta'];
const PUEDE_CREAR  = ['admin', 'supervisor', 'cajero'];
const PUEDE_ANULAR = ['admin', 'supervisor'];

router.get('/', auth, checkRol(...PUEDE_VER), async (_req, res) => {
  try {
    const r = await pool.query(
      `SELECT v.id_venta, v.numero_factura, v.fecha, v.total, v.estado,
              c.id_cliente,
              c.nombre  || ' ' || c.apellido AS cliente,
              c.telefono                      AS tel_cliente,
              e.id_empleado,
              e.nombre  || ' ' || e.apellido AS empleado,
              e.cargo
       FROM   venta    v
       JOIN   cliente  c ON v.id_cliente  = c.id_cliente
       JOIN   empleado e ON v.id_empleado = e.id_empleado
       ORDER  BY v.fecha DESC`
    );
    res.json(r.rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.get('/:id', auth, checkRol(...PUEDE_VER), async (req, res) => {
  try {
    const ventaR = await pool.query(
      `SELECT v.id_venta, v.numero_factura, v.fecha, v.total, v.estado,
              c.nombre  || ' ' || c.apellido AS cliente,
              c.email AS email_cliente, c.nit AS nit_cliente,
              e.nombre  || ' ' || e.apellido AS empleado, e.cargo
       FROM   venta    v
       JOIN   cliente  c ON v.id_cliente  = c.id_cliente
       JOIN   empleado e ON v.id_empleado = e.id_empleado
       WHERE  v.id_venta = $1`,
      [req.params.id]
    );
    if (!ventaR.rows.length)
      return res.status(404).json({ error: 'Venta no encontrada.' });

    const detalleR = await pool.query(
      `SELECT dv.id_detalle, dv.cantidad, dv.precio_unitario, dv.subtotal,
              p.id_producto, p.nombre AS producto, p.unidad_medida
       FROM   detalle_venta dv
       JOIN   producto      p ON dv.id_producto = p.id_producto
       WHERE  dv.id_venta = $1 ORDER BY p.nombre`,
      [req.params.id]
    );
    res.json({ ...ventaR.rows[0], detalle: detalleR.rows });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// Crear venta usando SP1: sp_crear_venta
router.post('/', auth, checkRol(...PUEDE_CREAR), async (req, res) => {
  const { id_cliente, id_empleado, items } = req.body;

  if (!id_cliente || !id_empleado || !Array.isArray(items) || items.length === 0)
    return res.status(400).json({ error: 'id_cliente, id_empleado e items son requeridos.' });

  try {
    const r = await pool.query(
      'CALL sp_crear_venta($1, $2, $3, NULL, NULL, NULL, NULL, NULL)',
      [id_cliente, id_empleado, JSON.stringify(items)]
    );
    const out = r.rows[0];

    if (!out.p_ok)
      return res.status(400).json({ error: out.p_mensaje, rollback: true });

    res.status(201).json({
      message:         out.p_mensaje,
      id_venta:        out.p_id_venta,
      numero_factura:  out.p_numero_factura,
      total:           out.p_total
    });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// Anular venta usando SP2: sp_anular_venta
router.put('/:id/anular', auth, checkRol(...PUEDE_ANULAR), async (req, res) => {
  try {
    const r = await pool.query(
      'CALL sp_anular_venta($1, NULL, NULL)',
      [req.params.id]
    );
    const out = r.rows[0];

    if (!out.p_ok)
      return res.status(400).json({ error: out.p_mensaje, rollback: true });

    res.json({ message: out.p_mensaje });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;
