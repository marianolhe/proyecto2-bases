const router = require('express').Router();
const pool   = require('../db');
const auth   = require('../middleware/auth');

// GET /api/proveedores
router.get('/', auth, async (_req, res) => {
  try {
    const r = await pool.query('SELECT * FROM proveedor ORDER BY nombre');
    res.json(r.rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// GET /api/proveedores/:id
router.get('/:id', auth, async (req, res) => {
  try {
    const r = await pool.query('SELECT * FROM proveedor WHERE id_proveedor=$1', [req.params.id]);
    if (!r.rows.length) return res.status(404).json({ error: 'Proveedor no encontrado.' });
    res.json(r.rows[0]);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// POST /api/proveedores
router.post('/', auth, async (req, res) => {
  const { nombre, contacto, telefono, email, direccion, nit } = req.body;
  if (!nombre) return res.status(400).json({ error: 'El nombre es requerido.' });
  try {
    const r = await pool.query(
      `INSERT INTO proveedor (nombre, contacto, telefono, email, direccion, nit)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [nombre.trim(), contacto||null, telefono||null, email||null, direccion||null, nit||null]
    );
    res.status(201).json(r.rows[0]);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// PUT /api/proveedores/:id
router.put('/:id', auth, async (req, res) => {
  const { nombre, contacto, telefono, email, direccion, nit } = req.body;
  if (!nombre) return res.status(400).json({ error: 'El nombre es requerido.' });
  try {
    const r = await pool.query(
      `UPDATE proveedor SET nombre=$1, contacto=$2, telefono=$3, email=$4,
              direccion=$5, nit=$6
       WHERE  id_proveedor=$7 RETURNING *`,
      [nombre.trim(), contacto||null, telefono||null, email||null, direccion||null, nit||null, req.params.id]
    );
    if (!r.rows.length) return res.status(404).json({ error: 'Proveedor no encontrado.' });
    res.json(r.rows[0]);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// DELETE /api/proveedores/:id
router.delete('/:id', auth, async (req, res) => {
  try {
    const r = await pool.query(
      'DELETE FROM proveedor WHERE id_proveedor=$1 RETURNING *', [req.params.id]
    );
    if (!r.rows.length) return res.status(404).json({ error: 'Proveedor no encontrado.' });
    res.json({ message: 'Proveedor eliminado correctamente.' });
  } catch (err) {
    if (err.code === '23503')
      return res.status(400).json({ error: 'No se puede eliminar: tiene productos asociados.' });
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
