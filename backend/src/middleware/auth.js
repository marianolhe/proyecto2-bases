module.exports = (req, res, next) => {
  if (!req.session?.user) {
    return res.status(401).json({ error: 'Sesión requerida. Por favor inicia sesión.' });
  }
  req.user = req.session.user;
  next();
};
