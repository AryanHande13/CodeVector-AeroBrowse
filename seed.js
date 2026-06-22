import fs from 'fs';
import path from 'path';
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import pool from './db.js';

dotenv.config();

async function createDbIfNotExists() {
  const dbUrl = process.env.DATABASE_URL;
  let tempConn;
  
  try {
    if (dbUrl) {
      const parsedUrl = new URL(dbUrl);
      const dbName = parsedUrl.pathname.replace('/', '');
      parsedUrl.pathname = ''; // Connect to server without database
      
      console.log(`Connecting to MySQL server to ensure database "${dbName}" exists...`);
      tempConn = await mysql.createConnection(parsedUrl.toString());
      await tempConn.query(`CREATE DATABASE IF NOT EXISTS \`${dbName}\``);
      console.log(`Database "${dbName}" is ready.`);
    } else {
      const host = process.env.DB_HOST || '127.0.0.1';
      const port = parseInt(process.env.DB_PORT || '3306', 10);
      const user = process.env.DB_USER || 'root';
      const password = process.env.DB_PASSWORD || '';
      const dbName = process.env.DB_NAME || 'product_browser';
      
      console.log(`Connecting to MySQL server to ensure database "${dbName}" exists...`);
      tempConn = await mysql.createConnection({ host, port, user, password });
      await tempConn.query(`CREATE DATABASE IF NOT EXISTS \`${dbName}\``);
      console.log(`Database "${dbName}" is ready.`);
    }
  } catch (err) {
    console.error('Error creating database:', err.message);
    throw err;
  } finally {
    if (tempConn) {
      await tempConn.end();
    }
  }
}

const TOTAL_PRODUCTS = 200000;
const BATCH_SIZE = 10000;

const ADJECTIVES = [
  'Wireless', 'Premium', 'Ultra-Durable', 'Smart', 'Ergonomic', 
  'Eco-Friendly', 'Portable', 'Minimalist', 'Compact', 'Pro', 
  'Vintage', 'Classic', 'Modern', 'Waterproof', 'Rechargeable',
  'High-Speed', 'Luxury', 'Pocket-sized', 'Heavy-Duty', 'Lightweight'
];

const NOUNS = [
  'Mouse', 'Keyboard', 'Headphones', 'Speaker', 'Monitor', 
  'Charger', 'Backpack', 'Thermos', 'Lamp', 'Desk Organizer', 
  'Phone Stand', 'Notebook', 'Coffee Mug', 'Screwdriver Set', 
  'Fitness Tracker', 'Water Bottle', 'Umbrella', 'Wallet', 'Cable Organizer',
  'Projector'
];

const CATEGORIES = [
  'Electronics', 'Clothing', 'Books', 'Home & Kitchen', 
  'Sports & Outdoors', 'Beauty & Personal Care', 'Toys & Games', 
  'Automotive', 'Office Products', 'Tools & Home Improvement'
];

function getRandomElement(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function generateProductName() {
  return `${getRandomElement(ADJECTIVES)} ${getRandomElement(NOUNS)}`;
}

async function runSchema() {
  console.log('Reading schema.sql...');
  const schemaPath = path.resolve('schema.sql');
  const schemaSql = fs.readFileSync(schemaPath, 'utf8');

  // Remove lines starting with comments
  const cleanSql = schemaSql
    .split('\n')
    .filter(line => !line.trim().startsWith('--'))
    .join('\n');

  // Split by semicolon
  const statements = cleanSql
    .split(';')
    .map(stmt => stmt.trim())
    .filter(stmt => stmt.length > 0);

  console.log('Applying schema to database...');
  for (const statement of statements) {
    try {
      await pool.query(statement);
    } catch (err) {
      console.error(`Error executing statement: ${statement.substring(0, 80)}...\nError: ${err.message}`);
      throw err;
    }
  }
  console.log('Schema applied successfully.');
}

async function seedDatabase() {
  const startTime = Date.now();
  
  // Ensure database exists before pool queries
  await createDbIfNotExists();
  
  console.log(`Starting seeding of ${TOTAL_PRODUCTS} products...`);

  await runSchema();

  let insertedCount = 0;
  const now = new Date();

  // Create products in batches to avoid memory overload and packet size limits
  for (let batchStart = 0; batchStart < TOTAL_PRODUCTS; batchStart += BATCH_SIZE) {
    const batchData = [];
    const currentBatchSize = Math.min(BATCH_SIZE, TOTAL_PRODUCTS - batchStart);

    for (let i = 0; i < currentBatchSize; i++) {
      const globalIndex = batchStart + i;
      
      const name = generateProductName() + ` #${globalIndex + 1}`;
      const category = getRandomElement(CATEGORIES);
      const price = parseFloat((Math.random() * 995 + 5).toFixed(2)); // Between 5.00 and 1000.00
      
      // Subtract time so that products have sequential, distinct timestamps
      // Subtracting 10 seconds per product. Product #1 is closest to now, #200000 is ~23 days ago.
      const createdAt = new Date(now.getTime() - globalIndex * 10000); 
      const updatedAt = createdAt;

      // Format dates for MySQL: 'YYYY-MM-DD HH:mm:ss.SSS'
      const formattedCreated = createdAt.toISOString().slice(0, 19).replace('T', ' ') + '.' + String(createdAt.getMilliseconds()).padStart(3, '0');
      const formattedUpdated = formattedCreated;

      batchData.push([name, category, price, formattedCreated, formattedUpdated]);
    }

    try {
      // MySQL bulk insert syntax: VALUES ? accepts array of arrays
      await pool.query(
        'INSERT INTO products (name, category, price, created_at, updated_at) VALUES ?',
        [batchData]
      );
      insertedCount += currentBatchSize;
      console.log(`Inserted ${insertedCount}/${TOTAL_PRODUCTS} products...`);
    } catch (err) {
      console.error(`Error inserting batch starting at ${batchStart}:`, err.message);
      throw err;
    }
  }

  const duration = ((Date.now() - startTime) / 1000).toFixed(2);
  console.log(`\nSuccessfully seeded ${insertedCount} products in ${duration} seconds!`);
}

seedDatabase()
  .then(() => {
    console.log('Seeding complete. Exiting.');
    process.exit(0);
  })
  .catch(err => {
    console.error('Seeding failed:', err);
    process.exit(1);
  });
