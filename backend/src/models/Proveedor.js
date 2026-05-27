const { DataTypes } = require('sequelize');
const sequelize = require('./index');

const Proveedor = sequelize.define('proveedor', {
  id_proveedor: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  nombre:       { type: DataTypes.STRING(150), allowNull: false },
  contacto:     { type: DataTypes.STRING(100) },
  telefono:     { type: DataTypes.STRING(20) },
  email:        { type: DataTypes.STRING(100) },
  direccion:    { type: DataTypes.TEXT },
  nit:          { type: DataTypes.STRING(20) }
}, { tableName: 'proveedor', timestamps: false });

module.exports = Proveedor;
