const router   = require('express').Router();
const auth     = require('../middleware/auth');
const checkRol = require('../middleware/checkRol');
const pool     = require('../db');
const Producto = require('../models/Producto');

const ADMIN_SUP  = ['admin', 'supervisor'];
const PUEDE_VER  = ['admin', 'supervisor', 'cajero', 'almacenero', 'consulta'];

// ORM CRUD #3 — Productos via Sequelize
// GET list: join con categoria y proveedor se mantiene en raw SQL (consulta avanzada)

router.get('/', auth, checkRol(...PUEDE_VER), async (_req, res) => {
  try {
    const r = await pool.query(
      `SELECT p.id_producto, p.nombre, p.descripcion, p.precio_unitario,
              p.stock, p.stock_minimo, p.unidad_medida, p.activo,
              c.id_categoria, c.nombre AS categoria,
              pr.id_proveedor, pr.nombre AS proveedor, p.created_at
       FROM   producto p
       JOIN   categoria  c  ON p.id_categoria = c.id_categoria
       JOIN   proveedor  pr ON p.id_proveedor  = pr.id_proveedor
       ORDER  BY p.nombre`
    );
    res.json(r.rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.get('/:id', auth, checkRol(...PUEDE_VER), async (req, res) => {
  try {
    const r = await pool.query(
      `SELECT p.*, c.nombre AS categoria, pr.nombre AS proveedor
       FROM   producto p
       JOIN   categoria  c  ON p.id_categoria = c.id_categoria
       JOIN   proveedor  pr ON p.id_proveedor  = pr.id_proveedor
       WHERE  p.id_producto = $1`,
      [req.params.id]
    );
    if (!r.rows.length) return res.status(404).json({ error: 'Producto no encontrado.' });
    res.json(r.rows[0]);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/', auth, checkRol(...ADMIN_SUP), async (req, res) => {
  const { nombre, descripcion, precio_unitario, stock, stock_minimo,
          unidad_medida, id_categoria, id_proveedor } = req.body;

  if (!nombre || !precio_unitario || !id_categoria || !id_proveedor)
    return res.status(400).json({ error: 'Nombre, precio, categoría y proveedor son requeridos.' });

  try {
    const row = await Producto.create({
      nombre:          nombre.trim(),
      descripcion:     descripcion     || null,
      precio_unitario: precio_unitario,
      stock:           stock           || 0,
      stock_minimo:    stock_minimo    || 5,
      unidad_medida:   unidad_medida   || 'unidad',
      id_categoria:    id_categoria,
      id_proveedor:    id_proveedor
    });
    res.status(201).json(row);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.put('/:id', auth, checkRol(...ADMIN_SUP), async (req, res) => {
  const { nombre, descripcion, precio_unitario, stock, stock_minimo,
          unidad_medida, id_categoria, id_proveedor, activo } = req.body;

  if (!nombre || !precio_unitario || !id_categoria || !id_proveedor)
    return res.status(400).json({ error: 'Nombre, precio, categoría y proveedor son requeridos.' });

  try {
    const [n, rows] = await Producto.update(
      {
        nombre:          nombre.trim(),
        descripcion:     descripcion     || null,
        precio_unitario: precio_unitario,
        stock:           stock           || 0,
        stock_minimo:    stock_minimo    || 5,
        unidad_medida:   unidad_medida   || 'unidad',
        id_categoria:    id_categoria,
        id_proveedor:    id_proveedor,
        activo:          activo !== undefined ? activo : true
      },
      { where: { id_producto: req.params.id }, returning: true }
    );
    if (n === 0) return res.status(404).json({ error: 'Producto no encontrado.' });
    res.json(rows[0]);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// Ajuste de stock vía SP3 (almacenero y admin/supervisor)
router.patch('/:id/stock', auth, checkRol('admin', 'supervisor', 'almacenero'), async (req, res) => {
  const { cantidad, operacion } = req.body;
  if (!cantidad || !operacion)
    return res.status(400).json({ error: 'cantidad y operacion son requeridos.' });

  try {
    const r = await pool.query(
      'CALL sp_actualizar_stock($1, $2, $3, NULL, NULL, NULL)',
      [req.params.id, cantidad, operacion]
    );
    const out = r.rows[0];
    if (!out.p_ok)
      return res.status(400).json({ error: out.p_mensaje });
    res.json({ message: out.p_mensaje, nuevo_stock: out.p_nuevo_stock });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// Ajuste de precio vía SP4
router.patch('/:id/precio', auth, checkRol(...ADMIN_SUP), async (req, res) => {
  const { nuevo_precio } = req.body;
  if (!nuevo_precio)
    return res.status(400).json({ error: 'nuevo_precio es requerido.' });

  try {
    const r = await pool.query(
      'CALL sp_ajustar_precio($1, $2, NULL, NULL)',
      [req.params.id, nuevo_precio]
    );
    const out = r.rows[0];
    if (!out.p_ok)
      return res.status(400).json({ error: out.p_mensaje });
    res.json({ message: out.p_mensaje });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.delete('/:id', auth, checkRol('admin'), async (req, res) => {
  try {
    const [n, rows] = await Producto.update(
      { activo: false },
      { where: { id_producto: req.params.id }, returning: true }
    );
    if (n === 0) return res.status(404).json({ error: 'Producto no encontrado.' });
    res.json({ message: 'Producto desactivado correctamente.' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;
