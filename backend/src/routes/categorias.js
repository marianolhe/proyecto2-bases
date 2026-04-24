const router = require('express').Router();
const pool   = require('../db');
const auth   = require('../middleware/auth');

// GET /api/categorias
router.get('/', auth, async (_req, res) => {
  try {
    const r = await pool.query('SELECT * FROM categoria ORDER BY nombre');
    res.json(r.rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// GET /api/categorias/:id
router.get('/:id', auth, async (req, res) => {
  try {
    const r = await pool.query('SELECT * FROM categoria WHERE id_categoria = $1', [req.params.id]);
    if (!r.rows.length) return res.status(404).json({ error: 'Categoría no encontrada.' });
    res.json(r.rows[0]);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// POST /api/categorias
router.post('/', auth, async (req, res) => {
  const { nombre, descripcion } = req.body;
  if (!nombre) return res.status(400).json({ error: 'El nombre es requerido.' });
  try {
    const r = await pool.query(
      'INSERT INTO categoria (nombre, descripcion) VALUES ($1, $2) RETURNING *',
      [nombre.trim(), descripcion || null]
    );
    res.status(201).json(r.rows[0]);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// PUT /api/categorias/:id
router.put('/:id', auth, async (req, res) => {
  const { nombre, descripcion } = req.body;
  if (!nombre) return res.status(400).json({ error: 'El nombre es requerido.' });
  try {
    const r = await pool.query(
      'UPDATE categoria SET nombre=$1, descripcion=$2 WHERE id_categoria=$3 RETURNING *',
      [nombre.trim(), descripcion || null, req.params.id]
    );
    if (!r.rows.length) return res.status(404).json({ error: 'Categoría no encontrada.' });
    res.json(r.rows[0]);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// DELETE /api/categorias/:id
router.delete('/:id', auth, async (req, res) => {
  try {
    const r = await pool.query(
      'DELETE FROM categoria WHERE id_categoria=$1 RETURNING *', [req.params.id]
    );
    if (!r.rows.length) return res.status(404).json({ error: 'Categoría no encontrada.' });
    res.json({ message: 'Categoría eliminada correctamente.' });
  } catch (err) {
    if (err.code === '23503')
      return res.status(400).json({ error: 'No se puede eliminar: tiene productos asociados.' });
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
