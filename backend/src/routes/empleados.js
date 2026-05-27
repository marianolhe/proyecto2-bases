const router   = require('express').Router();
const pool     = require('../db');
const auth     = require('../middleware/auth');
const checkRol = require('../middleware/checkRol');

// GET /api/empleados
router.get('/', auth, checkRol('admin', 'supervisor', 'cajero'), async (_req, res) => {
  try {
    const r = await pool.query(
      'SELECT * FROM empleado WHERE activo=TRUE ORDER BY apellido, nombre'
    );
    res.json(r.rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// GET /api/empleados/:id
router.get('/:id', auth, checkRol('admin', 'supervisor'), async (req, res) => {
  try {
    const r = await pool.query('SELECT * FROM empleado WHERE id_empleado=$1', [req.params.id]);
    if (!r.rows.length) return res.status(404).json({ error: 'Empleado no encontrado.' });
    res.json(r.rows[0]);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// POST /api/empleados
router.post('/', auth, checkRol('admin', 'supervisor'), async (req, res) => {
  const { nombre, apellido, cargo, telefono, email, fecha_contrato } = req.body;
  if (!nombre || !apellido || !cargo)
    return res.status(400).json({ error: 'Nombre, apellido y cargo son requeridos.' });
  try {
    const r = await pool.query(
      `INSERT INTO empleado (nombre, apellido, cargo, telefono, email, fecha_contrato)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [nombre.trim(), apellido.trim(), cargo.trim(),
       telefono||null, email||null, fecha_contrato||new Date().toISOString().split('T')[0]]
    );
    res.status(201).json(r.rows[0]);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// PUT /api/empleados/:id
router.put('/:id', auth, checkRol('admin', 'supervisor'), async (req, res) => {
  const { nombre, apellido, cargo, telefono, email, fecha_contrato, activo } = req.body;
  if (!nombre || !apellido || !cargo)
    return res.status(400).json({ error: 'Nombre, apellido y cargo son requeridos.' });
  try {
    const r = await pool.query(
      `UPDATE empleado
       SET    nombre=$1, apellido=$2, cargo=$3, telefono=$4, email=$5,
              fecha_contrato=$6, activo=$7
       WHERE  id_empleado=$8 RETURNING *`,
      [nombre.trim(), apellido.trim(), cargo.trim(), telefono||null, email||null,
       fecha_contrato||null, activo !== undefined ? activo : true, req.params.id]
    );
    if (!r.rows.length) return res.status(404).json({ error: 'Empleado no encontrado.' });
    res.json(r.rows[0]);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;
