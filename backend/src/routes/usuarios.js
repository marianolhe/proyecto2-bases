const router   = require('express').Router();
const pool     = require('../db');
const auth     = require('../middleware/auth');
const checkRol = require('../middleware/checkRol');

// Listar usuarios (solo admin)
router.get('/', auth, checkRol('admin'), async (_req, res) => {
  try {
    const r = await pool.query(
      `SELECT u.id_usuario, u.username, u.rol, u.activo, u.created_at,
              e.nombre || ' ' || e.apellido AS empleado, e.cargo
       FROM   usuario  u
       LEFT JOIN empleado e ON u.id_empleado = e.id_empleado
       ORDER  BY u.rol, u.username`
    );
    res.json(r.rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// Crear usuario usando SP5: sp_registrar_usuario
router.post('/', auth, checkRol('admin'), async (req, res) => {
  const { username, password, rol, id_empleado } = req.body;
  if (!username || !password || !rol || !id_empleado)
    return res.status(400).json({ error: 'username, password, rol e id_empleado son requeridos.' });

  try {
    const r = await pool.query(
      'CALL sp_registrar_usuario($1, $2, $3, $4, NULL, NULL, NULL)',
      [username, password, rol, id_empleado]
    );
    const out = r.rows[0];
    if (!out.p_ok)
      return res.status(400).json({ error: out.p_mensaje });
    res.status(201).json({ message: out.p_mensaje, id_usuario: out.p_id_usuario });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// Activar / desactivar usuario (solo admin)
router.patch('/:id/estado', auth, checkRol('admin'), async (req, res) => {
  const { activo } = req.body;
  if (activo === undefined)
    return res.status(400).json({ error: 'El campo activo es requerido.' });
  try {
    const r = await pool.query(
      'UPDATE usuario SET activo=$1 WHERE id_usuario=$2 RETURNING id_usuario, username, activo',
      [activo, req.params.id]
    );
    if (!r.rows.length) return res.status(404).json({ error: 'Usuario no encontrado.' });
    res.json(r.rows[0]);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;
