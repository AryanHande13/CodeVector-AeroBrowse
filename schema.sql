-- Create Database if not exists (uncomment if running locally as root)
-- CREATE DATABASE IF NOT EXISTS product_browser;
-- USE product_browser;

-- Drop table if it exists
DROP TABLE IF EXISTS products;

-- Create products table
CREATE TABLE products (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    category VARCHAR(100) NOT NULL,
    price DECIMAL(10, 2) NOT NULL,
    created_at DATETIME(3) NOT NULL,
    updated_at DATETIME(3) NOT NULL
);

-- Index for global browsing sorted newest first
CREATE INDEX idx_created_at_id ON products (created_at DESC, id DESC);

-- Index for category filtered browsing sorted newest first
CREATE INDEX idx_category_created_at_id ON products (category, created_at DESC, id DESC);
