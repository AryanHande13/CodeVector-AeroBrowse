# ⚡ AeroBrowse - High Performance Product Catalog Engine

A high-performance, real-time product browser engine built with **Node.js, Express, and MySQL** capable of scanning, filtering, and paginating over **200,000 products** instantly.

This project demonstrates a production-grade implementation of **Keyset (Cursor-Based) Pagination** to maintain perfect data integrity (no skipped or duplicate items) even when data is dynamically added or updated in real-time.

---

## 📊 Key Highlights & Benchmarks

* **⚡ Ultra-Fast Seeding:** Reset database, apply schemas, create composite indexes, and batch-insert **200,000 products** in **4.51 seconds**!
* **⚡ Sub-2ms Queries:** Retrieve paginated pages and filter categories in **1-2 milliseconds** under heavy table load using optimal composite indexes.
* **🟢 Real-time Stability Validator:** Includes a live validation badge that proves zero data duplication on page load during concurrent simulated write traffic.
* **✨ Modern Glassmorphic UI:** A dark themed browser interface loaded with active performance metrics and mock insertion simulators.

---

## 🔄 Keyset (Cursor) Pagination vs. Offset Pagination

### ❌ The Problem with Offset (`LIMIT 15 OFFSET 100000`)
1. **Performance Bottleneck:** The database must scan, sort, and discard all preceding `100,000` rows just to return the next 15. The query time scales linearly $O(N)$ and gets slower the deeper a user scrolls.
2. **Data Drifting:** If 50 new items are added at the top of the feed while a user is browsing Page 5, all products shift down by 50 indices. When the user requests Page 6, they will see duplicate products that shifted from the previous page.

### 🟢 The Solution: Cursor Pagination (`ORDER BY created_at DESC, id DESC`)
Rather than counting index offsets, we remember a stable reference point—the **timestamp** (`created_at`) and **unique ID** (`id`) of the last item on the page. To fetch the next page, we run:
```sql
SELECT * FROM products
WHERE created_at < ? OR (created_at = ? AND id < ?)
ORDER BY created_at DESC, id DESC
LIMIT 16;
```
* **Why it's fast:** The database utilizes composite B-Tree indexes to perform a fast binary search seek ($O(\log N)$) directly to the cursor's location, executing in **2ms** regardless of whether you are on Page 1 or Page 10,000.
* **Why it's stable:** Any new products added at the top of the feed will have a `created_at` timestamp greater than the cursor. They are naturally filtered out of the query page, ensuring the user pages downward smoothly with **zero duplicates** and **zero missing items**.
* **Tie-Breaker:** Since multiple products can share the exact same `created_at` timestamp (especially in batch inserts), the `id < ?` check acts as a deterministic tie-breaker to ensure stable ordering.

---

## 🏗️ Technical Stack

* **Runtime:** Node.js (ES Modules)
* **Backend Framework:** Express
* **Database:** MySQL 8.0 (compatible with Aiven, Clever Cloud, or local setups)
* **Database Driver:** `mysql2/promise` (connection pooling and native async/await support)
* **Frontend:** Vanilla HTML5, CSS3 (Custom HSL color palette), and JavaScript (dynamic pagination and validators)

---

## 🗂️ Project Structure

```bash
├── public/                # Frontend UI served by Express
│   ├── index.html         # Sleek glassmorphic template
│   ├── style.css          # Custom styling with cascading load animations
│   └── app.js             # Client-side pagination, sorting, and simulation logic
├── db.js                  # Database connection pool setup using mysql2
├── schema.sql             # SQL script for table schemas and composite indexes
├── seed.js                # Batched product generator script (200,000 rows in ~4.5s)
├── server.js              # Express API endpoints for products, categories, and creation
├── test-db.js             # Performance test utility measuring query times
├── AI_CHAT_LOG.md         # Full chronological dialog log with the AI Assistant
└── package.json           # Scripts and dependency setup
```

---

## 🚀 Quick Start Guide

### 1. Prerequisite Configuration
Create a `.env` file in the root directory (or rename `.env.example`):
```env
PORT=3000
DATABASE_URL=mysql://username:password@127.0.0.1:3306/product_browser
```
*(Supports either a single `DATABASE_URL` or individual host/port configuration fields).*

### 2. Install Dependencies
```bash
npm install
```

### 3. Seed the Database
Resets database, creates the table structure, defines composite indexes, and seeds 200,000 products:
```bash
npm run seed
```

### 4. Test Query Latencies
Verify database connectivity and measure query speed:
```bash
npm run test-db
```

### 5. Launch the Web App
```bash
npm start
```
Open **[http://localhost:3000](http://localhost:3000)** in your browser.

---

## 📈 Database Index Design Details

We utilize two composite indexes in MySQL to maximize search performance:

1. **`idx_created_at_id (created_at DESC, id DESC)`**
   * Optimized for global feed browsing. Enables MySQL to read pre-sorted rows without executing a filesort step.
2. **`idx_category_created_at_id (category, created_at DESC, id DESC)`**
   * Optimized for category-filtered browsing. The equality check on `category` narrows down the query space instantly, and MySQL reads the remaining columns directly in pre-sorted order.
