const router = require('express').Router();
const pool   = require('../db');
const auth   = require('../middleware/auth');

// con_ventas=true filtra solo clientes que tienen al menos una venta completada
router.get('/', auth, async (req, res) => {
  try {
    let query, params = [];

    if (req.query.con_ventas === 'true') {
      query = `
        SELECT c.*
        FROM   cliente c
        WHERE  EXISTS (
          SELECT 1
          FROM   venta v
          WHERE  v.id_cliente = c.id_cliente
            AND  v.estado     = 'completada'
        )
        ORDER BY c.apellido, c.nombre`;
    } else {
      query = 'SELECT * FROM cliente ORDER BY apellido, nombre';
    }

    const r = await pool.query(query, params);
    res.json(r.rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.get('/:id', auth, async (req, res) => {
  try {
    const r = await pool.query('SELECT * FROM cliente WHERE id_cliente=$1', [req.params.id]);
    if (!r.rows.length) return res.status(404).json({ error: 'Cliente no encontrado.' });
    res.json(r.rows[0]);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/', auth, async (req, res) => {
  const { nombre, apellido, telefono, email, direccion, nit } = req.body;
  if (!nombre || !apellido)
    return res.status(400).json({ error: 'Nombre y apellido son requeridos.' });
  try {
    const r = await pool.query(
      `INSERT INTO cliente (nombre, apellido, telefono, email, direccion, nit)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [nombre.trim(), apellido.trim(), telefono||null, email||null, direccion||null, nit||null]
    );
    res.status(201).json(r.rows[0]);
  } catch (err) {
    if (err.code === '23505')
      return res.status(400).json({ error: 'El email ya está registrado.' });
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id', auth, async (req, res) => {
  const { nombre, apellido, telefono, email, direccion, nit } = req.body;
  if (!nombre || !apellido)
    return res.status(400).json({ error: 'Nombre y apellido son requeridos.' });
  try {
    const r = await pool.query(
      `UPDATE cliente
       SET    nombre=$1, apellido=$2, telefono=$3, email=$4, direccion=$5, nit=$6
       WHERE  id_cliente=$7 RETURNING *`,
      [nombre.trim(), apellido.trim(), telefono||null, email||null, direccion||null, nit||null, req.params.id]
    );
    if (!r.rows.length) return res.status(404).json({ error: 'Cliente no encontrado.' });
    res.json(r.rows[0]);
  } catch (err) {
    if (err.code === '23505')
      return res.status(400).json({ error: 'El email ya está registrado.' });
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', auth, async (req, res) => {
  try {
    const r = await pool.query(
      'DELETE FROM cliente WHERE id_cliente=$1 RETURNING *', [req.params.id]
    );
    if (!r.rows.length) return res.status(404).json({ error: 'Cliente no encontrado.' });
    res.json({ message: 'Cliente eliminado correctamente.' });
  } catch (err) {
    if (err.code === '23503')
      return res.status(400).json({ error: 'No se puede eliminar: tiene ventas registradas.' });
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
