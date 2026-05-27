module.exports = (...roles) => (req, res, next) => {
  if (!req.session?.user)
    return res.status(401).json({ error: 'Sesión requerida. Por favor inicia sesión.' });

  if (!roles.includes(req.session.user.rol))
    return res.status(403).json({
      error: `Acceso denegado. Se requiere uno de los siguientes roles: ${roles.join(', ')}.`
    });

  req.user = req.session.user;
  next();
};
