-- proyecto tienda cc3088 BD1 UVG

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE SEQUENCE IF NOT EXISTS factura_seq START WITH 1 INCREMENT BY 1;

CREATE TABLE categoria (
    id_categoria SERIAL        PRIMARY KEY,
    nombre       VARCHAR(100)  NOT NULL,
    descripcion  TEXT
);

CREATE TABLE proveedor (
    id_proveedor SERIAL        PRIMARY KEY,
    nombre       VARCHAR(150)  NOT NULL,
    contacto     VARCHAR(100),
    telefono     VARCHAR(20),
    email        VARCHAR(100),
    direccion    TEXT,
    nit          VARCHAR(20)
);

CREATE TABLE producto (
    id_producto     SERIAL          PRIMARY KEY,
    nombre          VARCHAR(150)    NOT NULL,
    descripcion     TEXT,
    precio_unitario NUMERIC(10,2)   NOT NULL CHECK (precio_unitario >= 0),
    stock           INT             NOT NULL DEFAULT 0 CHECK (stock >= 0),
    stock_minimo    INT             NOT NULL DEFAULT 5,
    unidad_medida   VARCHAR(30)     NOT NULL DEFAULT 'unidad',
    id_categoria    INT             NOT NULL REFERENCES categoria(id_categoria),
    id_proveedor    INT             NOT NULL REFERENCES proveedor(id_proveedor),
    activo          BOOLEAN         NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMP       NOT NULL DEFAULT NOW()
);

CREATE TABLE cliente (
    id_cliente  SERIAL        PRIMARY KEY,
    nombre      VARCHAR(100)  NOT NULL,
    apellido    VARCHAR(100)  NOT NULL,
    telefono    VARCHAR(20),
    email       VARCHAR(100)  UNIQUE,
    direccion   TEXT,
    nit         VARCHAR(20),
    created_at  TIMESTAMP     NOT NULL DEFAULT NOW()
);

CREATE TABLE empleado (
    id_empleado    SERIAL        PRIMARY KEY,
    nombre         VARCHAR(100)  NOT NULL,
    apellido       VARCHAR(100)  NOT NULL,
    cargo          VARCHAR(100)  NOT NULL,
    telefono       VARCHAR(20),
    email          VARCHAR(100),
    fecha_contrato DATE          NOT NULL DEFAULT CURRENT_DATE,
    activo         BOOLEAN       NOT NULL DEFAULT TRUE
);

CREATE TABLE usuario (
    id_usuario    SERIAL        PRIMARY KEY,
    username      VARCHAR(50)   NOT NULL UNIQUE,
    password_hash VARCHAR(255)  NOT NULL,
    rol           VARCHAR(20)   NOT NULL DEFAULT 'cajero'
                                CHECK (rol IN ('admin','supervisor','cajero','almacenero','consulta')),
    id_empleado   INT           REFERENCES empleado(id_empleado),
    activo        BOOLEAN       NOT NULL DEFAULT TRUE,
    created_at    TIMESTAMP     NOT NULL DEFAULT NOW()
);

CREATE TABLE venta (
    id_venta       SERIAL         PRIMARY KEY,
    numero_factura VARCHAR(20)    NOT NULL UNIQUE,
    fecha          TIMESTAMP      NOT NULL DEFAULT NOW(),
    total          NUMERIC(10,2)  NOT NULL DEFAULT 0 CHECK (total >= 0),
    estado         VARCHAR(20)    NOT NULL DEFAULT 'completada'
                                  CHECK (estado IN ('completada','anulada')),
    id_cliente     INT            NOT NULL REFERENCES cliente(id_cliente),
    id_empleado    INT            NOT NULL REFERENCES empleado(id_empleado)
);

CREATE TABLE detalle_venta (
    id_detalle      SERIAL         PRIMARY KEY,
    id_venta        INT            NOT NULL REFERENCES venta(id_venta) ON DELETE CASCADE,
    id_producto     INT            NOT NULL REFERENCES producto(id_producto),
    cantidad        INT            NOT NULL CHECK (cantidad > 0),
    precio_unitario NUMERIC(10,2)  NOT NULL CHECK (precio_unitario >= 0),
    subtotal        NUMERIC(10,2)  GENERATED ALWAYS AS (cantidad * precio_unitario) STORED
);
