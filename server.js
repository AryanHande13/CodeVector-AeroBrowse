import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import pool from './db.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// Serve frontend static files
app.use(express.static(path.resolve('public')));

/**
 * Helper to encode cursor object to base64
 */
function encodeCursor(createdAt, id) {
  const cursorObj = { created_at: createdAt, id };
  return Buffer.from(JSON.stringify(cursorObj)).toString('base64');
}

/**
 * Helper to decode base64 cursor to object
 */
function decodeCursor(cursorStr) {
  try {
    const decoded = Buffer.from(cursorStr, 'base64').toString('utf8');
    const parsed = JSON.parse(decoded);
    if (!parsed.created_at || !parsed.id) return null;
    return {
      created_at: new Date(parsed.created_at),
      id: parseInt(parsed.id, 10)
    };
  } catch (err) {
    return null;
  }
}

/**
 * GET /api/categories
 * Returns a list of distinct product categories
 */
app.get('/api/categories', async (req, res) => {
  try {
    // Uses index idx_category_created_at_id efficiently
    const [rows] = await pool.query('SELECT DISTINCT category FROM products ORDER BY category ASC');
    const categories = rows.map(r => r.category);
    res.json({ categories });
  } catch (err) {
    console.error('Error fetching categories:', err.message);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

/**
 * GET /api/products
 * Returns a cursor-paginated list of products, optionally filtered by category
 */
app.get('/api/products', async (req, res) => {
  try {
    const limit = Math.min(Math.max(parseInt(req.query.limit || '20', 10), 1), 100);
    const category = req.query.category || null;
    const cursorStr = req.query.cursor || null;

    // Decode cursor if provided
    let cursor = null;
    if (cursorStr) {
      cursor = decodeCursor(cursorStr);
      if (!cursor) {
        return res.status(400).json({ error: 'Invalid cursor parameter' });
      }
    }

    // We query (limit + 1) rows to determine if there is a next page
    const queryLimit = limit + 1;

    let sql = '';
    let params = [];

    if (category) {
      if (cursor) {
        // Filter by category + page after cursor
        sql = `
          SELECT * FROM products
          WHERE category = ? 
            AND (created_at < ? OR (created_at = ? AND id < ?))
          ORDER BY created_at DESC, id DESC
          LIMIT ?
        `;
        params = [category, cursor.created_at, cursor.created_at, cursor.id, queryLimit];
      } else {
        // Filter by category (first page)
        sql = `
          SELECT * FROM products
          WHERE category = ?
          ORDER BY created_at DESC, id DESC
          LIMIT ?
        `;
        params = [category, queryLimit];
      }
    } else {
      if (cursor) {
        // Global feed + page after cursor
        sql = `
          SELECT * FROM products
          WHERE created_at < ? OR (created_at = ? AND id < ?)
          ORDER BY created_at DESC, id DESC
          LIMIT ?
        `;
        params = [cursor.created_at, cursor.created_at, cursor.id, queryLimit];
      } else {
        // Global feed (first page)
        sql = `
          SELECT * FROM products
          ORDER BY created_at DESC, id DESC
          LIMIT ?
        `;
        params = [queryLimit];
      }
    }

    const startTime = Date.now();
    const [rows] = await pool.query(sql, params);
    const queryDurationMs = Date.now() - startTime;

    // Check if we have more rows than requested limit
    const hasMore = rows.length > limit;
    
    // If we have more rows, slice the array to the requested limit
    const products = hasMore ? rows.slice(0, limit) : rows;

    // Generate next cursor if there are more products
    let nextCursor = null;
    if (hasMore && products.length > 0) {
      const lastItem = products[products.length - 1];
      nextCursor = encodeCursor(lastItem.created_at, lastItem.id);
    }

    res.json({
      products,
      next_cursor: nextCursor,
      has_more: hasMore,
      meta: {
        count: products.length,
        query_time_ms: queryDurationMs
      }
    });

  } catch (err) {
    console.error('Error fetching products:', err.message);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

/**
 * POST /api/products
 * Inserts a new product (used to test real-time additions)
 */
app.post('/api/products', async (req, res) => {
  try {
    const { name, category, price } = req.body;

    if (!name || !category || price === undefined) {
      return res.status(400).json({ error: 'name, category, and price are required fields' });
    }

    const numericPrice = parseFloat(price);
    if (isNaN(numericPrice) || numericPrice < 0) {
      return res.status(400).json({ error: 'price must be a positive number' });
    }

    const now = new Date();
    // Format date for MySQL: 'YYYY-MM-DD HH:mm:ss.SSS'
    const formattedDate = now.toISOString().slice(0, 19).replace('T', ' ') + '.' + String(now.getMilliseconds()).padStart(3, '0');

    const [result] = await pool.query(
      'INSERT INTO products (name, category, price, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
      [name, category, numericPrice, formattedDate, formattedDate]
    );

    res.status(201).json({
      message: 'Product created successfully',
      product: {
        id: result.insertId,
        name,
        category,
        price: numericPrice,
        created_at: now,
        updated_at: now
      }
    });

  } catch (err) {
    console.error('Error creating product:', err.message);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// Start the server
app.listen(PORT, () => {
  console.log(`\n======================================================`);
  console.log(`Product Browser API is running on http://localhost:${PORT}`);
  console.log(`======================================================\n`);
});
