const router   = require('express').Router();
const { Op }   = require('sequelize');
const auth     = require('../middleware/auth');
const checkRol = require('../middleware/checkRol');
const Cliente  = require('../models/Cliente');
const pool     = require('../db');

const NO_CONSULTA = ['admin', 'supervisor', 'cajero'];

// ORM CRUD #2 — Clientes via Sequelize

router.get('/', auth, checkRol(...NO_CONSULTA, 'almacenero', 'consulta'), async (req, res) => {
  try {
    let where = {};

    if (req.query.con_ventas === 'true') {
      // subquery: mantiene raw SQL para compatibilidad con CTE de reportes
      const r = await pool.query(
        `SELECT c.* FROM cliente c
         WHERE EXISTS (
           SELECT 1 FROM venta v
           WHERE v.id_cliente = c.id_cliente AND v.estado = 'completada'
         )
         ORDER BY c.apellido, c.nombre`
      );
      return res.json(r.rows);
    }

    const rows = await Cliente.findAll({
      where,
      order: [['apellido', 'ASC'], ['nombre', 'ASC']]
    });
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.get('/:id', auth, async (req, res) => {
  try {
    const row = await Cliente.findByPk(req.params.id);
    if (!row) return res.status(404).json({ error: 'Cliente no encontrado.' });
    res.json(row);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/', auth, checkRol(...NO_CONSULTA), async (req, res) => {
  const { nombre, apellido, telefono, email, direccion, nit } = req.body;
  if (!nombre || !apellido)
    return res.status(400).json({ error: 'Nombre y apellido son requeridos.' });
  try {
    const row = await Cliente.create({
      nombre:    nombre.trim(),
      apellido:  apellido.trim(),
      telefono:  telefono  || null,
      email:     email     || null,
      direccion: direccion || null,
      nit:       nit       || null
    });
    res.status(201).json(row);
  } catch (err) {
    if (err.name === 'SequelizeUniqueConstraintError')
      return res.status(400).json({ error: 'El email ya está registrado.' });
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id', auth, checkRol(...NO_CONSULTA), async (req, res) => {
  const { nombre, apellido, telefono, email, direccion, nit } = req.body;
  if (!nombre || !apellido)
    return res.status(400).json({ error: 'Nombre y apellido son requeridos.' });
  try {
    const [n, rows] = await Cliente.update(
      {
        nombre:    nombre.trim(),
        apellido:  apellido.trim(),
        telefono:  telefono  || null,
        email:     email     || null,
        direccion: direccion || null,
        nit:       nit       || null
      },
      { where: { id_cliente: req.params.id }, returning: true }
    );
    if (n === 0) return res.status(404).json({ error: 'Cliente no encontrado.' });
    res.json(rows[0]);
  } catch (err) {
    if (err.name === 'SequelizeUniqueConstraintError')
      return res.status(400).json({ error: 'El email ya está registrado.' });
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', auth, checkRol('admin'), async (req, res) => {
  try {
    const n = await Cliente.destroy({ where: { id_cliente: req.params.id } });
    if (n === 0) return res.status(404).json({ error: 'Cliente no encontrado.' });
    res.json({ message: 'Cliente eliminado correctamente.' });
  } catch (err) {
    if (err.name === 'SequelizeForeignKeyConstraintError')
      return res.status(400).json({ error: 'No se puede eliminar: tiene ventas registradas.' });
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
