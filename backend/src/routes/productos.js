const router = require('express').Router();
const pool   = require('../db');
const auth   = require('../middleware/auth');

// trae todos los productos con su categoria y proveedor
router.get('/', auth, async (_req, res) => {
  try {
    const r = await pool.query(
      `SELECT p.id_producto,
              p.nombre,
              p.descripcion,
              p.precio_unitario,
              p.stock,
              p.stock_minimo,
              p.unidad_medida,
              p.activo,
              c.id_categoria,
              c.nombre          AS categoria,
              pr.id_proveedor,
              pr.nombre         AS proveedor,
              p.created_at
       FROM   producto   p
       JOIN   categoria  c  ON p.id_categoria = c.id_categoria
       JOIN   proveedor  pr ON p.id_proveedor  = pr.id_proveedor
       ORDER  BY p.nombre`
    );
    res.json(r.rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.get('/:id', auth, async (req, res) => {
  try {
    const r = await pool.query(
      `SELECT p.*, c.nombre AS categoria, pr.nombre AS proveedor
       FROM   producto p
       JOIN   categoria c  ON p.id_categoria = c.id_categoria
       JOIN   proveedor pr ON p.id_proveedor  = pr.id_proveedor
       WHERE  p.id_producto = $1`,
      [req.params.id]
    );
    if (!r.rows.length) return res.status(404).json({ error: 'Producto no encontrado.' });
    res.json(r.rows[0]);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/', auth, async (req, res) => {
  const { nombre, descripcion, precio_unitario, stock, stock_minimo,
          unidad_medida, id_categoria, id_proveedor } = req.body;

  if (!nombre || !precio_unitario || !id_categoria || !id_proveedor)
    return res.status(400).json({ error: 'Nombre, precio, categoría y proveedor son requeridos.' });

  try {
    const r = await pool.query(
      `INSERT INTO producto
         (nombre, descripcion, precio_unitario, stock, stock_minimo, unidad_medida, id_categoria, id_proveedor)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [nombre.trim(), descripcion||null, precio_unitario,
       stock||0, stock_minimo||5, unidad_medida||'unidad', id_categoria, id_proveedor]
    );
    res.status(201).json(r.rows[0]);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.put('/:id', auth, async (req, res) => {
  const { nombre, descripcion, precio_unitario, stock, stock_minimo,
          unidad_medida, id_categoria, id_proveedor, activo } = req.body;

  if (!nombre || !precio_unitario || !id_categoria || !id_proveedor)
    return res.status(400).json({ error: 'Nombre, precio, categoría y proveedor son requeridos.' });

  try {
    const r = await pool.query(
      `UPDATE producto
       SET    nombre=$1, descripcion=$2, precio_unitario=$3, stock=$4,
              stock_minimo=$5, unidad_medida=$6, id_categoria=$7,
              id_proveedor=$8, activo=$9
       WHERE  id_producto=$10 RETURNING *`,
      [nombre.trim(), descripcion||null, precio_unitario, stock||0,
       stock_minimo||5, unidad_medida||'unidad', id_categoria, id_proveedor,
       activo !== undefined ? activo : true, req.params.id]
    );
    if (!r.rows.length) return res.status(404).json({ error: 'Producto no encontrado.' });
    res.json(r.rows[0]);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// baja logica, no se borra fisicamente
router.delete('/:id', auth, async (req, res) => {
  try {
    const r = await pool.query(
      'UPDATE producto SET activo=FALSE WHERE id_producto=$1 RETURNING *', [req.params.id]
    );
    if (!r.rows.length) return res.status(404).json({ error: 'Producto no encontrado.' });
    res.json({ message: 'Producto desactivado correctamente.' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;
