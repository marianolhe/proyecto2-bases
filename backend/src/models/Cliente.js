const { DataTypes } = require('sequelize');
const sequelize = require('./index');

const Cliente = sequelize.define('cliente', {
  id_cliente: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  nombre:     { type: DataTypes.STRING(100), allowNull: false },
  apellido:   { type: DataTypes.STRING(100), allowNull: false },
  telefono:   { type: DataTypes.STRING(20) },
  email:      { type: DataTypes.STRING(100), unique: true },
  direccion:  { type: DataTypes.TEXT },
  nit:        { type: DataTypes.STRING(20) },
  created_at: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
}, { tableName: 'cliente', timestamps: false });

module.exports = Cliente;
