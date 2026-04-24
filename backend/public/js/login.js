/* login.js */

// Si ya hay sesión activa en el servidor, redirigir al dashboard
(async () => {
  const res = await fetch('/api/auth/me', { credentials: 'include' });
  if (res.ok) window.location.href = '/dashboard.html';
})();

document.getElementById('login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = document.getElementById('btn-login');
  const err = document.getElementById('error-msg');
  err.style.display = 'none';
  btn.disabled    = true;
  btn.textContent = 'Ingresando...';

  try {
    await api.post('/auth/login', {
      username: document.getElementById('username').value.trim(),
      password: document.getElementById('password').value
    });
    window.location.href = '/dashboard.html';
  } catch (error) {
    err.textContent   = error.message;
    err.style.display = 'flex';
    btn.disabled      = false;
    btn.textContent   = 'Iniciar Sesión';
  }
});
