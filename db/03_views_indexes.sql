-- indices y vistas para la tienda

-- indices para las columnas mas consultadas
CREATE INDEX idx_producto_categoria  ON producto(id_categoria);
CREATE INDEX idx_producto_proveedor  ON producto(id_proveedor);
CREATE INDEX idx_venta_cliente       ON venta(id_cliente);
CREATE INDEX idx_venta_fecha         ON venta(fecha);
CREATE INDEX idx_detalle_producto    ON detalle_venta(id_producto);
CREATE INDEX idx_usuario_username    ON usuario(username);

-- vista principal de ventas con datos de cliente y empleado
CREATE OR REPLACE VIEW vw_reporte_ventas AS
SELECT
    v.id_venta,
    v.numero_factura,
    v.fecha,
    v.estado,
    c.nombre  || ' ' || c.apellido  AS cliente,
    c.id_cliente,
    e.nombre  || ' ' || e.apellido  AS empleado,
    e.id_empleado,
    e.cargo,
    COUNT(dv.id_detalle)            AS total_items,
    SUM(dv.cantidad)                AS total_unidades,
    v.total
FROM venta v
JOIN cliente        c  ON v.id_cliente  = c.id_cliente
JOIN empleado       e  ON v.id_empleado = e.id_empleado
LEFT JOIN detalle_venta dv ON v.id_venta = dv.id_venta
GROUP BY
    v.id_venta, v.numero_factura, v.fecha, v.estado,
    cliente, c.id_cliente, empleado, e.id_empleado, e.cargo, v.total;

-- productos que estan por debajo del stock minimo
CREATE OR REPLACE VIEW vw_stock_bajo AS
SELECT
    p.id_producto,
    p.nombre                     AS producto,
    cat.nombre                   AS categoria,
    prov.nombre                  AS proveedor,
    prov.telefono                AS tel_proveedor,
    p.stock                      AS stock_actual,
    p.stock_minimo,
    (p.stock_minimo - p.stock)   AS faltante,
    p.precio_unitario
FROM producto p
JOIN categoria cat  ON p.id_categoria = cat.id_categoria
JOIN proveedor prov ON p.id_proveedor = prov.id_proveedor
WHERE p.stock < p.stock_minimo
  AND p.activo = TRUE
ORDER BY faltante DESC;

-- productos mas vendidos
CREATE OR REPLACE VIEW vw_top_productos AS
SELECT
    p.id_producto,
    p.nombre                        AS producto,
    cat.nombre                      AS categoria,
    SUM(dv.cantidad)                AS unidades_vendidas,
    SUM(dv.subtotal)                AS ingresos_totales,
    COUNT(DISTINCT dv.id_venta)     AS veces_vendido
FROM detalle_venta dv
JOIN producto       p   ON dv.id_producto = p.id_producto
JOIN categoria      cat ON p.id_categoria = cat.id_categoria
JOIN venta          v   ON dv.id_venta    = v.id_venta
WHERE v.estado = 'completada'
GROUP BY p.id_producto, p.nombre, cat.nombre
ORDER BY unidades_vendidas DESC;
