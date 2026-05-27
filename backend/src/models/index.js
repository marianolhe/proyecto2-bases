const { Sequelize } = require('sequelize');

const sequelize = new Sequelize(
  process.env.DB_NAME,
  process.env.DB_USER,
  process.env.DB_PASSWORD,
  {
    host:    process.env.DB_HOST || 'db',
    port:    parseInt(process.env.DB_PORT) || 5432,
    dialect: 'postgres',
    logging: false,
    define:  { timestamps: false, underscored: true }
  }
);

module.exports = sequelize;
