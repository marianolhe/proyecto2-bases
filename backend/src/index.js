require('dotenv').config();
const express = require('express');
const session = require('express-session');
const path    = require('path');

const app = express();

app.use(express.json());

app.use(session({
  secret:            process.env.SESSION_SECRET || 'clave_secreta_dev',
  resave:            false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    maxAge:   8 * 60 * 60 * 1000  // 8 horas
  }
}));

app.use(express.static(path.join(__dirname, '..', 'public')));

app.use('/api/auth',        require('./routes/auth'));
app.use('/api/categorias',  require('./routes/categorias'));
app.use('/api/proveedores', require('./routes/proveedores'));
app.use('/api/productos',   require('./routes/productos'));
app.use('/api/clientes',    require('./routes/clientes'));
app.use('/api/empleados',   require('./routes/empleados'));
app.use('/api/ventas',      require('./routes/ventas'));
app.use('/api/reportes',    require('./routes/reportes'));
app.use('/api/usuarios',    require('./routes/usuarios'));

app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));

// cualquier ruta no-api devuelve el frontend
app.get('*', (_req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'login.html'));
});

app.use((err, _req, res, _next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Error interno del servidor', detail: err.message });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`servidor corriendo en http://localhost:${PORT}`));
