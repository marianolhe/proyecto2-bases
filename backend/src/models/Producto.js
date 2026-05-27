const { DataTypes } = require('sequelize');
const sequelize = require('./index');

const Producto = sequelize.define('producto', {
  id_producto:     { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  nombre:          { type: DataTypes.STRING(150), allowNull: false },
  descripcion:     { type: DataTypes.TEXT },
  precio_unitario: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
  stock:           { type: DataTypes.INTEGER, defaultValue: 0 },
  stock_minimo:    { type: DataTypes.INTEGER, defaultValue: 5 },
  unidad_medida:   { type: DataTypes.STRING(30), defaultValue: 'unidad' },
  id_categoria:    { type: DataTypes.INTEGER, allowNull: false },
  id_proveedor:    { type: DataTypes.INTEGER, allowNull: false },
  activo:          { type: DataTypes.BOOLEAN, defaultValue: true },
  created_at:      { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
}, { tableName: 'producto', timestamps: false });

module.exports = Producto;
