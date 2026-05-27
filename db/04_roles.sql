-- ============================================================
--  Proyecto 3 — Roles y permisos a nivel de DBMS
--  5 roles con CREATE ROLE + GRANT/REVOKE granular por tabla
-- ============================================================

-- ── 1. rol_admin ─────────────────────────────────────────────
-- Acceso completo a todas las tablas y secuencias.
CREATE ROLE rol_admin;

GRANT SELECT, INSERT, UPDATE, DELETE ON
    categoria, proveedor, producto, cliente, empleado,
    usuario, venta, detalle_venta
TO rol_admin;

GRANT USAGE, SELECT, UPDATE ON SEQUENCE
    categoria_id_categoria_seq,
    proveedor_id_proveedor_seq,
    producto_id_producto_seq,
    cliente_id_cliente_seq,
    empleado_id_empleado_seq,
    usuario_id_usuario_seq,
    venta_id_venta_seq,
    detalle_venta_id_detalle_seq,
    factura_seq
TO rol_admin;

-- ── 2. rol_supervisor ────────────────────────────────────────
-- Gestiona catálogo (productos, categorías, proveedores) y
-- empleados; puede ver ventas y clientes pero no eliminarlos.
CREATE ROLE rol_supervisor;

GRANT SELECT, INSERT, UPDATE, DELETE ON
    categoria, proveedor, producto, empleado
TO rol_supervisor;

GRANT SELECT, INSERT, UPDATE ON cliente TO rol_supervisor;
GRANT SELECT ON venta, detalle_venta, usuario TO rol_supervisor;

GRANT USAGE, SELECT, UPDATE ON SEQUENCE
    categoria_id_categoria_seq,
    proveedor_id_proveedor_seq,
    producto_id_producto_seq,
    cliente_id_cliente_seq,
    empleado_id_empleado_seq,
    factura_seq,
    venta_id_venta_seq,
    detalle_venta_id_detalle_seq
TO rol_supervisor;

-- ── 3. rol_cajero ────────────────────────────────────────────
-- Registra ventas, consulta productos y clientes.
-- No puede modificar catálogo ni ver reportes administrativos.
CREATE ROLE rol_cajero;

GRANT SELECT ON
    producto, categoria, proveedor, empleado
TO rol_cajero;

GRANT SELECT, INSERT, UPDATE ON cliente TO rol_cajero;
GRANT SELECT, INSERT ON venta, detalle_venta TO rol_cajero;

GRANT USAGE, SELECT, UPDATE ON SEQUENCE
    cliente_id_cliente_seq,
    venta_id_venta_seq,
    detalle_venta_id_detalle_seq,
    factura_seq
TO rol_cajero;

-- ── 4. rol_almacenero ────────────────────────────────────────
-- Administra stock de productos; no accede a ventas ni clientes.
CREATE ROLE rol_almacenero;

GRANT SELECT ON categoria, proveedor TO rol_almacenero;
GRANT SELECT, UPDATE ON producto TO rol_almacenero;

-- ── 5. rol_consulta ──────────────────────────────────────────
-- Solo lectura. Ideal para auditoría o consultas externas.
CREATE ROLE rol_consulta;

GRANT SELECT ON
    categoria, proveedor, producto, cliente,
    venta, detalle_venta, empleado
TO rol_consulta;

-- ── Asignación de roles al usuario principal de la app ───────
-- El usuario proy3 es el superusuario de la BD (dueño de los objetos)
-- y puede acceder a todo. Los roles anteriores documentan la
-- política de permisos del negocio y pueden asignarse a usuarios
-- de conexión dedicados por rol.
GRANT rol_admin       TO proy3;
GRANT rol_supervisor  TO proy3;
GRANT rol_cajero      TO proy3;
GRANT rol_almacenero  TO proy3;
GRANT rol_consulta    TO proy3;
