# Proyecto 3 — Sistema de Gestión de Tienda con Seguridad a Nivel de BD

**cc3088 Bases de Datos 1 | UVG, Ciclo 1 2026**

Extensión del Proyecto 2: incorpora seguridad a nivel de base de datos mediante roles y permisos, stored procedures y ORM (Sequelize).

---

## Cómo correrlo (desde cero)

Solo se necesita Docker Desktop instalado y corriendo.

```bash
git clone <url-del-repo>
cd proyecto2-bases
git checkout proyecto-3

cp .env.example .env

docker compose up --build
```

En unos 30–60 segundos la app estará disponible en **http://localhost**

> **Nota:** Si ya tenías volúmenes del Proyecto 2, bórralos primero:
> ```bash
> docker compose down -v
> docker compose up --build
> ```

---

## Credenciales fijas para calificación

```
DB_USER=proy3
DB_PASSWORD=secret
DB_NAME=tienda
```

---

## Usuarios de prueba (un usuario por cada rol)

| Username      | Contraseña     | Rol         | Permisos                                        |
|---------------|----------------|-------------|-------------------------------------------------|
| `admin`       | `admin123`     | admin       | Acceso completo a todo el sistema               |
| `supervisor1` | `super123`     | supervisor  | Gestión de catálogo, reportes, ventas (lectura) |
| `cajero01`    | `cajero123`    | cajero      | Crear/ver ventas, ver productos y clientes      |
| `almacen01`   | `almacen123`   | almacenero  | Ver productos y actualizar stock                |
| `consulta01`  | `consulta123`  | consulta    | Solo lectura en productos, ventas y clientes    |

---

## Roles en el DBMS (PostgreSQL)

Definidos en `db/04_roles.sql` con `CREATE ROLE` + `GRANT`/`REVOKE` granulares:

| Rol de BD         | Acceso                                                                 |
|-------------------|------------------------------------------------------------------------|
| `rol_admin`       | SELECT/INSERT/UPDATE/DELETE en todas las tablas y secuencias           |
| `rol_supervisor`  | CRUD en categoria/proveedor/producto/empleado; SELECT/INSERT/UPDATE en cliente; SELECT en venta/usuario |
| `rol_cajero`      | SELECT en producto/categoria; SELECT/INSERT en venta/detalle_venta; SELECT/INSERT/UPDATE en cliente |
| `rol_almacenero`  | SELECT/UPDATE en producto; SELECT en categoria/proveedor               |
| `rol_consulta`    | SELECT en todas las tablas (solo lectura)                              |

---

## Stored Procedures (invocados desde el backend)

Definidos en `db/05_stored_procedures.sql`:

| Procedure               | Descripción                                                        | Notas                                      |
|-------------------------|--------------------------------------------------------------------|--------------------------------------------|
| `sp_crear_venta`        | Registra una venta completa validando stock                        | INOUT params, COMMIT/ROLLBACK explícito    |
| `sp_anular_venta`       | Anula una venta y restaura el stock                                | Transacción con ROLLBACK                   |
| `sp_actualizar_stock`   | Agrega o reduce stock de un producto                               | INOUT params + manejo de excepciones       |
| `sp_ajustar_precio`     | Actualiza precio con validación                                    | PROCEDURE con ROLLBACK                     |
| `sp_registrar_usuario`  | Crea usuario con hash bcrypt via pgcrypto                          | Valida rol y username único                |

---

## ORM (Sequelize)

Configurado en `backend/src/models/`. Utilizado en:
- **Categorías** — GET/POST/PUT/DELETE (CRUD completo)
- **Clientes** — GET/POST/PUT/DELETE (CRUD completo)
- **Productos** — POST/PUT/DELETE (escritura vía ORM; GET con joins usa raw SQL)

---

## Qué tiene el sistema

**CRUD completo de:**
- Productos (con categoría y proveedor)
- Clientes, Empleados, Categorías y Proveedores
- Usuarios (gestión de cuentas, solo admin)

**Módulo de ventas:**
- Registro de ventas invocando `sp_crear_venta` (stored procedure con transacción)
- Anulación de ventas invocando `sp_anular_venta` (stock se restaura automáticamente)

**Reportes (admin y supervisor únicamente):**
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
├── db/
│   ├── 01_schema.sql              ← tablas, PKs, FKs, constraints
│   ├── 02_seeds.sql               ← datos de prueba (5 roles, ≥25 filas)
│   ├── 03_views_indexes.sql       ← VIEWs e índices
│   ├── 04_roles.sql               ← 5 CREATE ROLE + GRANT/REVOKE  ← NUEVO
│   └── 05_stored_procedures.sql   ← 5 stored procedures            ← NUEVO
└── backend/
    ├── Dockerfile
    ├── package.json
    └── src/
        ├── index.js
        ├── db.js
        ├── middleware/
        │   ├── auth.js
        │   └── checkRol.js        ← NUEVO
        ├── models/                ← NUEVO (Sequelize ORM)
        │   ├── index.js
        │   ├── Categoria.js
        │   ├── Cliente.js
        │   ├── Producto.js
        │   └── Proveedor.js
        └── routes/
            ├── auth.js
            ├── categorias.js      ← ORM
            ├── proveedores.js
            ├── productos.js       ← ORM + SP3/SP4
            ├── clientes.js        ← ORM
            ├── empleados.js
            ├── ventas.js          ← SP1/SP2
            ├── reportes.js        ← solo admin/supervisor
            └── usuarios.js        ← NUEVO (SP5)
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

# apagar y borrar la base de datos (necesario si cambió el schema)
docker compose down -v

# reconstruir después de cambios en el backend
docker compose up --build
```

---

## Datos de conexión a la BD

```
Usuario:       proy3
Password:      secret
Base de datos: tienda
Host:          localhost
Puerto:        5432
```
