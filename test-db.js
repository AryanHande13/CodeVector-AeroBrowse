import pool from './db.js';

async function testDatabase() {
  console.log('Testing MySQL database connection pool...');
  try {
    const startTime = Date.now();
    const [rows] = await pool.query('SELECT 1 + 1 AS solution');
    console.log('Database connection successful!');
    console.log(`Connection test latency: ${Date.now() - startTime}ms`);
    console.log(`Solution query: 1 + 1 = ${rows[0].solution}`);
    
    // Check if table exists and count records
    const [tables] = await pool.query("SHOW TABLES LIKE 'products'");
    if (tables.length > 0) {
      console.log("Table 'products' exists.");
      const [countResult] = await pool.query('SELECT COUNT(*) AS total FROM products');
      console.log(`Total products in database: ${countResult[0].total.toLocaleString()}`);
      
      if (countResult[0].total > 0) {
        console.log('\nRunning test cursor query...');
        const testStart = Date.now();
        // Fetch first page
        const [firstPage] = await pool.query('SELECT * FROM products ORDER BY created_at DESC, id DESC LIMIT 15');
        const elapsed = Date.now() - testStart;
        console.log(`Successfully fetched first page (15 products) in ${elapsed}ms.`);
        
        if (firstPage.length > 0) {
          const lastItem = firstPage[firstPage.length - 1];
          console.log(`Last item on first page: ID=${lastItem.id}, created_at=${lastItem.created_at.toISOString()}`);
          
          // Fetch next page using cursor
          const cursorStart = Date.now();
          const [secondPage] = await pool.query(
            'SELECT * FROM products WHERE created_at < ? OR (created_at = ? AND id < ?) ORDER BY created_at DESC, id DESC LIMIT 15',
            [lastItem.created_at, lastItem.created_at, lastItem.id]
          );
          const cursorElapsed = Date.now() - cursorStart;
          console.log(`Successfully fetched second page using cursor in ${cursorElapsed}ms.`);
          console.log(`Second page items count: ${secondPage.length}`);
          if (secondPage.length > 0) {
            console.log(`First item on second page: ID=${secondPage[0].id}, created_at=${secondPage[0].created_at.toISOString()}`);
          }
        }
      }
    } else {
      console.log("Table 'products' does NOT exist yet. Please run: npm run seed");
    }
  } catch (error) {
    console.error('\nDatabase Connection Error details:');
    console.error('===================================');
    console.error('Message:', error.message);
    console.error('Code:', error.code);
    console.error('Errno:', error.errno);
    console.error('SQL State:', error.sqlState);
    console.error('===================================');
    console.error('Please check your .env configuration file and ensure your MySQL server is running.');
  } finally {
    process.exit(0);
  }
}

testDatabase();
