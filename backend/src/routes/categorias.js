const router    = require('express').Router();
const auth      = require('../middleware/auth');
const checkRol  = require('../middleware/checkRol');
const Categoria = require('../models/Categoria');

const ADMIN_SUP = ['admin', 'supervisor'];

// ORM CRUD #1 — Categorias via Sequelize

router.get('/', auth, async (_req, res) => {
  try {
    const rows = await Categoria.findAll({ order: [['nombre', 'ASC']] });
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.get('/:id', auth, async (req, res) => {
  try {
    const row = await Categoria.findByPk(req.params.id);
    if (!row) return res.status(404).json({ error: 'Categoría no encontrada.' });
    res.json(row);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/', auth, checkRol(...ADMIN_SUP), async (req, res) => {
  const { nombre, descripcion } = req.body;
  if (!nombre) return res.status(400).json({ error: 'El nombre es requerido.' });
  try {
    const row = await Categoria.create({ nombre: nombre.trim(), descripcion: descripcion || null });
    res.status(201).json(row);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.put('/:id', auth, checkRol(...ADMIN_SUP), async (req, res) => {
  const { nombre, descripcion } = req.body;
  if (!nombre) return res.status(400).json({ error: 'El nombre es requerido.' });
  try {
    const [n, rows] = await Categoria.update(
      { nombre: nombre.trim(), descripcion: descripcion || null },
      { where: { id_categoria: req.params.id }, returning: true }
    );
    if (n === 0) return res.status(404).json({ error: 'Categoría no encontrada.' });
    res.json(rows[0]);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.delete('/:id', auth, checkRol('admin'), async (req, res) => {
  try {
    const n = await Categoria.destroy({ where: { id_categoria: req.params.id } });
    if (n === 0) return res.status(404).json({ error: 'Categoría no encontrada.' });
    res.json({ message: 'Categoría eliminada correctamente.' });
  } catch (err) {
    if (err.name === 'SequelizeForeignKeyConstraintError')
      return res.status(400).json({ error: 'No se puede eliminar: tiene productos asociados.' });
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
