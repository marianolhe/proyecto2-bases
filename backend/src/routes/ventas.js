const router = require('express').Router();
const pool   = require('../db');
const auth   = require('../middleware/auth');

router.get('/', auth, async (_req, res) => {
  try {
    const r = await pool.query(
      `SELECT v.id_venta,
              v.numero_factura,
              v.fecha,
              v.total,
              v.estado,
              c.id_cliente,
              c.nombre  || ' ' || c.apellido  AS cliente,
              c.telefono                       AS tel_cliente,
              e.id_empleado,
              e.nombre  || ' ' || e.apellido  AS empleado,
              e.cargo
       FROM   venta    v
       JOIN   cliente  c ON v.id_cliente  = c.id_cliente
       JOIN   empleado e ON v.id_empleado = e.id_empleado
       ORDER  BY v.fecha DESC`
    );
    res.json(r.rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.get('/:id', auth, async (req, res) => {
  try {
    const ventaR = await pool.query(
      `SELECT v.id_venta,
              v.numero_factura,
              v.fecha,
              v.total,
              v.estado,
              c.nombre  || ' ' || c.apellido  AS cliente,
              c.email                          AS email_cliente,
              c.nit                            AS nit_cliente,
              e.nombre  || ' ' || e.apellido  AS empleado,
              e.cargo
       FROM   venta    v
       JOIN   cliente  c ON v.id_cliente  = c.id_cliente
       JOIN   empleado e ON v.id_empleado = e.id_empleado
       WHERE  v.id_venta = $1`,
      [req.params.id]
    );
    if (!ventaR.rows.length)
      return res.status(404).json({ error: 'Venta no encontrada.' });

    const detalleR = await pool.query(
      `SELECT dv.id_detalle,
              dv.cantidad,
              dv.precio_unitario,
              dv.subtotal,
              p.id_producto,
              p.nombre    AS producto,
              p.unidad_medida
       FROM   detalle_venta dv
       JOIN   producto      p  ON dv.id_producto = p.id_producto
       WHERE  dv.id_venta = $1
       ORDER  BY p.nombre`,
      [req.params.id]
    );

    res.json({ ...ventaR.rows[0], detalle: detalleR.rows });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/', auth, async (req, res) => {
  const { id_cliente, id_empleado, items } = req.body;

  if (!id_cliente || !id_empleado || !Array.isArray(items) || items.length === 0)
    return res.status(400).json({ error: 'id_cliente, id_empleado e items son requeridos.' });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // verificar stock y guardar precio actual de cada producto
    for (const item of items) {
      if (!item.id_producto || !item.cantidad || item.cantidad <= 0)
        throw new Error('Cada ítem debe tener id_producto y cantidad mayor a 0.');

      const stockR = await client.query(
        `SELECT stock, precio_unitario, nombre
         FROM   producto
         WHERE  id_producto = $1 AND activo = TRUE`,
        [item.id_producto]
      );
      if (!stockR.rows.length)
        throw new Error(`Producto ID ${item.id_producto} no encontrado o inactivo.`);

      const prod = stockR.rows[0];
      if (prod.stock < item.cantidad)
        throw new Error(
          `Stock insuficiente para "${prod.nombre}". Disponible: ${prod.stock}, solicitado: ${item.cantidad}.`
        );

      item._precio = parseFloat(prod.precio_unitario);
      item._nombre = prod.nombre;
    }

    const total = items.reduce((s, i) => s + i.cantidad * i._precio, 0);

    const seqR = await client.query("SELECT nextval('factura_seq') AS seq");
    const numeroFactura = `FAC-${String(seqR.rows[0].seq).padStart(6, '0')}`;

    const ventaR = await client.query(
      `INSERT INTO venta (numero_factura, id_cliente, id_empleado, total)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [numeroFactura, id_cliente, id_empleado, total.toFixed(2)]
    );
    const venta = ventaR.rows[0];

    for (const item of items) {
      await client.query(
        `INSERT INTO detalle_venta (id_venta, id_producto, cantidad, precio_unitario)
         VALUES ($1, $2, $3, $4)`,
        [venta.id_venta, item.id_producto, item.cantidad, item._precio]
      );
      await client.query(
        'UPDATE producto SET stock = stock - $1 WHERE id_producto = $2',
        [item.cantidad, item.id_producto]
      );
    }

    await client.query('COMMIT');

    res.status(201).json({
      message: `Venta ${numeroFactura} registrada exitosamente.`,
      venta
    });

  } catch (err) {
    await client.query('ROLLBACK');
    res.status(400).json({
      error:    err.message,
      rollback: true,
      detail:   'La transacción fue revertida. No se realizaron cambios.'
    });
  } finally {
    client.release();
  }
});

// anular venta y devolver stock
router.put('/:id/anular', auth, async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const ventaR = await client.query(
      `SELECT * FROM venta WHERE id_venta=$1`, [req.params.id]
    );
    if (!ventaR.rows.length)
      throw new Error('Venta no encontrada.');
    if (ventaR.rows[0].estado === 'anulada')
      throw new Error('La venta ya está anulada.');

    const detalleR = await client.query(
      'SELECT id_producto, cantidad FROM detalle_venta WHERE id_venta=$1', [req.params.id]
    );
    for (const d of detalleR.rows) {
      await client.query(
        'UPDATE producto SET stock = stock + $1 WHERE id_producto = $2',
        [d.cantidad, d.id_producto]
      );
    }

    await client.query(
      `UPDATE venta SET estado='anulada' WHERE id_venta=$1`, [req.params.id]
    );

    await client.query('COMMIT');
    res.json({ message: 'Venta anulada y stock restaurado correctamente.' });

  } catch (err) {
    await client.query('ROLLBACK');
    res.status(400).json({ error: err.message, rollback: true });
  } finally {
    client.release();
  }
});

module.exports = router;
