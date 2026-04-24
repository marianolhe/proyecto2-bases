const router = require('express').Router();
const pool   = require('../db');

router.post('/login', async (req, res) => {
  const { username, password } = req.body;

  if (!username || !password)
    return res.status(400).json({ error: 'Usuario y contraseña son requeridos.' });

  try {
    const result = await pool.query(
      `SELECT u.id_usuario, u.username, u.rol, u.id_empleado,
              e.nombre || ' ' || e.apellido AS nombre_completo
       FROM   usuario  u
       JOIN   empleado e ON u.id_empleado = e.id_empleado
       WHERE  u.username      = $1
         AND  u.password_hash = crypt($2, u.password_hash)
         AND  u.activo        = TRUE`,
      [username, password]
    );

    if (result.rows.length === 0)
      return res.status(401).json({ error: 'Usuario o contraseña incorrectos.' });

    const user = result.rows[0];

    req.session.user = {
      id:          user.id_usuario,
      username:    user.username,
      rol:         user.rol,
      nombre:      user.nombre_completo,
      id_empleado: user.id_empleado
    };

    res.json({ user: req.session.user });

  } catch (err) {
    res.status(500).json({ error: 'Error en el servidor.', detail: err.message });
  }
});

router.post('/logout', (req, res) => {
  req.session.destroy((err) => {
    if (err) return res.status(500).json({ error: 'Error al cerrar sesión.' });
    res.clearCookie('connect.sid');
    res.json({ message: 'Sesión cerrada correctamente.' });
  });
});

// verifica si hay sesion activa
router.get('/me', (req, res) => {
  if (!req.session?.user)
    return res.status(401).json({ error: 'No hay sesión activa.' });
  res.json({ user: req.session.user });
});

module.exports = router;
