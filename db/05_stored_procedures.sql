-- ============================================================
--  Proyecto 3 — Stored Procedures
--  5 procedures invocados desde el backend
-- ============================================================

-- ── SP1: sp_crear_venta ──────────────────────────────────────
-- Registra una venta completa.
-- Parámetros INOUT devuelven el resultado al backend.
-- Transacción explícita con COMMIT / ROLLBACK.
-- Criterios cubiertos:
--   • stored procedure invocado desde el backend
--   • parámetros INOUT + manejo de excepciones
--   • transacción explícita con ROLLBACK
CREATE OR REPLACE PROCEDURE sp_crear_venta(
    p_id_cliente      IN  INT,
    p_id_empleado     IN  INT,
    p_items           IN  JSONB,
    INOUT p_id_venta       INT     DEFAULT NULL,
    INOUT p_numero_factura VARCHAR DEFAULT NULL,
    INOUT p_total          NUMERIC DEFAULT NULL,
    INOUT p_ok             BOOLEAN DEFAULT FALSE,
    INOUT p_mensaje        TEXT    DEFAULT NULL
)
LANGUAGE plpgsql
AS $$
DECLARE
    v_item        JSONB;
    v_id_prod     INT;
    v_cantidad    INT;
    v_precio      NUMERIC(10,2);
    v_stock       INT;
    v_nombre_prod VARCHAR;
    v_total       NUMERIC(10,2) := 0;
    v_seq         BIGINT;
BEGIN
    -- validar que haya ítems
    IF p_items IS NULL OR jsonb_array_length(p_items) = 0 THEN
        p_ok      := FALSE;
        p_mensaje := 'La lista de ítems no puede estar vacía.';
        ROLLBACK;
        RETURN;
    END IF;

    -- verificar stock de cada producto
    FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
        v_id_prod  := (v_item->>'id_producto')::INT;
        v_cantidad := (v_item->>'cantidad')::INT;

        IF v_cantidad <= 0 THEN
            p_ok      := FALSE;
            p_mensaje := 'La cantidad debe ser mayor a 0.';
            ROLLBACK;
            RETURN;
        END IF;

        SELECT stock, precio_unitario, nombre
          INTO v_stock, v_precio, v_nombre_prod
          FROM producto
         WHERE id_producto = v_id_prod AND activo = TRUE;

        IF NOT FOUND THEN
            p_ok      := FALSE;
            p_mensaje := 'Producto ID ' || v_id_prod || ' no encontrado o inactivo.';
            ROLLBACK;
            RETURN;
        END IF;

        IF v_stock < v_cantidad THEN
            p_ok      := FALSE;
            p_mensaje := 'Stock insuficiente para "' || v_nombre_prod ||
                         '". Disponible: ' || v_stock || ', solicitado: ' || v_cantidad || '.';
            ROLLBACK;
            RETURN;
        END IF;

        v_total := v_total + (v_cantidad * v_precio);
    END LOOP;

    -- generar número de factura
    SELECT nextval('factura_seq') INTO v_seq;
    p_numero_factura := 'FAC-' || LPAD(v_seq::TEXT, 6, '0');
    p_total          := v_total;

    -- insertar cabecera de venta
    INSERT INTO venta (numero_factura, id_cliente, id_empleado, total)
    VALUES (p_numero_factura, p_id_cliente, p_id_empleado, v_total)
    RETURNING id_venta INTO p_id_venta;

    -- insertar detalles y descontar stock
    FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
        v_id_prod  := (v_item->>'id_producto')::INT;
        v_cantidad := (v_item->>'cantidad')::INT;

        SELECT precio_unitario INTO v_precio
          FROM producto WHERE id_producto = v_id_prod;

        INSERT INTO detalle_venta (id_venta, id_producto, cantidad, precio_unitario)
        VALUES (p_id_venta, v_id_prod, v_cantidad, v_precio);

        UPDATE producto SET stock = stock - v_cantidad WHERE id_producto = v_id_prod;
    END LOOP;

    p_ok      := TRUE;
    p_mensaje := 'Venta ' || p_numero_factura || ' registrada exitosamente.';
    COMMIT;

EXCEPTION WHEN OTHERS THEN
    p_ok      := FALSE;
    p_mensaje := 'Error al crear venta: ' || SQLERRM;
    ROLLBACK;
END;
$$;


-- ── SP2: sp_anular_venta ─────────────────────────────────────
-- Anula una venta y restaura el stock de cada producto.
-- Transacción explícita con ROLLBACK ante cualquier error.
CREATE OR REPLACE PROCEDURE sp_anular_venta(
    p_id_venta IN  INT,
    INOUT p_ok      BOOLEAN DEFAULT FALSE,
    INOUT p_mensaje TEXT    DEFAULT NULL
)
LANGUAGE plpgsql
AS $$
DECLARE
    v_estado  VARCHAR;
    v_detalle RECORD;
BEGIN
    SELECT estado INTO v_estado
      FROM venta WHERE id_venta = p_id_venta;

    IF NOT FOUND THEN
        p_ok      := FALSE;
        p_mensaje := 'Venta no encontrada.';
        ROLLBACK;
        RETURN;
    END IF;

    IF v_estado = 'anulada' THEN
        p_ok      := FALSE;
        p_mensaje := 'La venta ya está anulada.';
        ROLLBACK;
        RETURN;
    END IF;

    -- restaurar stock
    FOR v_detalle IN
        SELECT id_producto, cantidad
          FROM detalle_venta WHERE id_venta = p_id_venta
    LOOP
        UPDATE producto
           SET stock = stock + v_detalle.cantidad
         WHERE id_producto = v_detalle.id_producto;
    END LOOP;

    UPDATE venta SET estado = 'anulada' WHERE id_venta = p_id_venta;

    p_ok      := TRUE;
    p_mensaje := 'Venta anulada y stock restaurado correctamente.';
    COMMIT;

EXCEPTION WHEN OTHERS THEN
    p_ok      := FALSE;
    p_mensaje := 'Error al anular venta: ' || SQLERRM;
    ROLLBACK;
END;
$$;


-- ── SP3: sp_actualizar_stock ─────────────────────────────────
-- Ajusta el stock de un producto (agregar o reducir).
-- Parámetros INOUT + manejo de excepciones explícito.
CREATE OR REPLACE PROCEDURE sp_actualizar_stock(
    p_id_producto IN  INT,
    p_cantidad    IN  INT,
    p_operacion   IN  VARCHAR,       -- 'agregar' | 'reducir'
    INOUT p_nuevo_stock INT  DEFAULT NULL,
    INOUT p_ok          BOOLEAN DEFAULT FALSE,
    INOUT p_mensaje     TEXT    DEFAULT NULL
)
LANGUAGE plpgsql
AS $$
DECLARE
    v_stock_actual INT;
    v_nombre       VARCHAR;
BEGIN
    IF p_cantidad <= 0 THEN
        p_ok      := FALSE;
        p_mensaje := 'La cantidad debe ser mayor a 0.';
        ROLLBACK;
        RETURN;
    END IF;

    IF p_operacion NOT IN ('agregar', 'reducir') THEN
        p_ok      := FALSE;
        p_mensaje := 'Operación inválida. Use "agregar" o "reducir".';
        ROLLBACK;
        RETURN;
    END IF;

    SELECT stock, nombre INTO v_stock_actual, v_nombre
      FROM producto WHERE id_producto = p_id_producto AND activo = TRUE;

    IF NOT FOUND THEN
        p_ok      := FALSE;
        p_mensaje := 'Producto no encontrado o inactivo.';
        ROLLBACK;
        RETURN;
    END IF;

    IF p_operacion = 'reducir' AND v_stock_actual < p_cantidad THEN
        p_ok      := FALSE;
        p_mensaje := 'Stock insuficiente para "' || v_nombre ||
                     '". Disponible: ' || v_stock_actual || '.';
        ROLLBACK;
        RETURN;
    END IF;

    IF p_operacion = 'agregar' THEN
        UPDATE producto
           SET stock = stock + p_cantidad
         WHERE id_producto = p_id_producto
        RETURNING stock INTO p_nuevo_stock;
    ELSE
        UPDATE producto
           SET stock = stock - p_cantidad
         WHERE id_producto = p_id_producto
        RETURNING stock INTO p_nuevo_stock;
    END IF;

    p_ok      := TRUE;
    p_mensaje := 'Stock de "' || v_nombre || '" actualizado a ' || p_nuevo_stock || '.';
    COMMIT;

EXCEPTION WHEN OTHERS THEN
    p_ok      := FALSE;
    p_mensaje := 'Error al actualizar stock: ' || SQLERRM;
    ROLLBACK;
END;
$$;


-- ── SP4: sp_ajustar_precio ───────────────────────────────────
-- Actualiza el precio de un producto con validación.
-- PROCEDURE con INOUT + ROLLBACK explícito.
CREATE OR REPLACE PROCEDURE sp_ajustar_precio(
    p_id_producto  IN  INT,
    p_nuevo_precio IN  NUMERIC,
    INOUT p_ok         BOOLEAN DEFAULT FALSE,
    INOUT p_mensaje    TEXT    DEFAULT NULL
)
LANGUAGE plpgsql
AS $$
DECLARE
    v_nombre VARCHAR;
BEGIN
    IF p_nuevo_precio <= 0 THEN
        p_ok      := FALSE;
        p_mensaje := 'El precio debe ser mayor a 0.';
        ROLLBACK;
        RETURN;
    END IF;

    SELECT nombre INTO v_nombre
      FROM producto WHERE id_producto = p_id_producto AND activo = TRUE;

    IF NOT FOUND THEN
        p_ok      := FALSE;
        p_mensaje := 'Producto no encontrado o inactivo.';
        ROLLBACK;
        RETURN;
    END IF;

    UPDATE producto
       SET precio_unitario = p_nuevo_precio
     WHERE id_producto = p_id_producto;

    p_ok      := TRUE;
    p_mensaje := 'Precio de "' || v_nombre || '" actualizado a Q' || p_nuevo_precio || '.';
    COMMIT;

EXCEPTION WHEN OTHERS THEN
    p_ok      := FALSE;
    p_mensaje := 'Error al ajustar precio: ' || SQLERRM;
    ROLLBACK;
END;
$$;


-- ── SP5: sp_registrar_usuario ────────────────────────────────
-- Crea un nuevo usuario en el sistema con hash bcrypt via pgcrypto.
-- Verifica que el rol sea válido y que el username no exista.
CREATE OR REPLACE PROCEDURE sp_registrar_usuario(
    p_username    IN  VARCHAR,
    p_password    IN  VARCHAR,
    p_rol         IN  VARCHAR,
    p_id_empleado IN  INT,
    INOUT p_id_usuario INT     DEFAULT NULL,
    INOUT p_ok         BOOLEAN DEFAULT FALSE,
    INOUT p_mensaje    TEXT    DEFAULT NULL
)
LANGUAGE plpgsql
AS $$
BEGIN
    IF p_rol NOT IN ('admin','supervisor','cajero','almacenero','consulta') THEN
        p_ok      := FALSE;
        p_mensaje := 'Rol inválido: ' || p_rol;
        ROLLBACK;
        RETURN;
    END IF;

    IF EXISTS (SELECT 1 FROM usuario WHERE username = p_username) THEN
        p_ok      := FALSE;
        p_mensaje := 'El username "' || p_username || '" ya existe.';
        ROLLBACK;
        RETURN;
    END IF;

    INSERT INTO usuario (username, password_hash, rol, id_empleado)
    VALUES (p_username, crypt(p_password, gen_salt('bf')), p_rol, p_id_empleado)
    RETURNING id_usuario INTO p_id_usuario;

    p_ok      := TRUE;
    p_mensaje := 'Usuario "' || p_username || '" creado correctamente con rol ' || p_rol || '.';
    COMMIT;

EXCEPTION WHEN OTHERS THEN
    p_ok      := FALSE;
    p_mensaje := 'Error al registrar usuario: ' || SQLERRM;
    ROLLBACK;
END;
$$;
