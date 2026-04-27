# Proyecto 2 — Sistema de Gestión de Tienda

**cc3088 Bases de Datos 1 | UVG, Ciclo 1 2026**

Este proyecto es una aplicación web para gestionar el inventario y las ventas de una tienda. Tiene frontend, un backend con API REST y una base de datos PostgreSQL, todo corriendo en Docker para que sea fácil de levantar.
---

## Cómo correrlo

Solo se necesita tener Docker Desktop instalado y corriendo.

```bash
git clone <url-del-repo>
cd proyecto2-bases

cp .env.example .env

docker compose up --build
```

En unos 30 segundos la app debería estar disponible en **http://localhost**

## Usuarios de prueba

| Usuario       | Contraseña  | Rol        |
|---------------|-------------|------------|
| `admin`       | `admin123`  | admin      |
| `cajero01`    | `cajero123` | cajero     |
| `supervisor1` | `admin123`  | supervisor |

---

## Qué tiene el sistema

**CRUD completo de:**
- Productos (con categoría y proveedor)
- Clientes, Empleados, Categorías y Proveedores

**Módulo de ventas:**
- Registro de ventas con varios productos a la vez
- El stock se descuenta automáticamente (usando transacción con ROLLBACK por si algo falla)
- Se pueden anular ventas y el stock se restaura

**Reportes:**
- Historial de ventas con filtros por fecha y estado
- Top 10 clientes por monto gastado
- Ventas por empleado con agregaciones
- Productos más vendidos
- Productos con stock bajo el promedio general
- Resumen de ingresos por mes
- Exportar a CSV y PDF

---

## Estructura de archivos

```
proyecto2-bases/
├── docker-compose.yml
├── .env.example
├── erd-proy2.pgerd.png
├── docs/
│   ├── modelo_relacional.docx
│   └── normalizacion_3fn.docx
├── db/
│   ├── 01_schema.sql          ← tablas, PKs, FKs, constraints
│   ├── 02_seeds.sql           ← datos de prueba (≥25 filas por tabla)
│   └── 03_views_indexes.sql   ← VIEWs e índices
└── backend/
    ├── Dockerfile
    ├── package.json
    └── src/
        ├── index.js
        ├── db.js
        ├── middleware/auth.js
        └── routes/
            ├── auth.js
            ├── categorias.js
            ├── proveedores.js
            ├── productos.js
            ├── clientes.js
            ├── empleados.js
            ├── ventas.js
            └── reportes.js
```

---

## Comandos útiles

```bash
# ver logs en tiempo real
docker compose logs -f

# solo los logs del backend
docker compose logs -f backend

# apagar todo
docker compose down

# apagar y borrar la base de datos
docker compose down -v

# reconstruir después de cambios en el backend
docker compose up --build
```

---

## Datos de conexión a la BD

```
Usuario:       proy2
Password:      secret
Base de datos: tienda
```
