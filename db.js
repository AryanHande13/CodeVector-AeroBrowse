import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

dotenv.config();

const dbUrl = process.env.DATABASE_URL;
let pool;

try {
  if (dbUrl) {
    console.log('Connecting to database using DATABASE_URL...');
    pool = mysql.createPool({
      uri: dbUrl,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0
    });
  } else {
    console.log('Connecting to database using individual configuration fields...');
    pool = mysql.createPool({
      host: process.env.DB_HOST || '127.0.0.1',
      port: parseInt(process.env.DB_PORT || '3306', 10),
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_NAME || 'product_browser',
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0
    });
  }
} catch (error) {
  console.error('Failed to create MySQL pool:', error.message);
  process.exit(1);
}

export default pool;
