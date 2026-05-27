const { DataTypes } = require('sequelize');
const sequelize = require('./index');

const Categoria = sequelize.define('categoria', {
  id_categoria: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  nombre:       { type: DataTypes.STRING(100), allowNull: false },
  descripcion:  { type: DataTypes.TEXT }
}, { tableName: 'categoria', timestamps: false });

module.exports = Categoria;
