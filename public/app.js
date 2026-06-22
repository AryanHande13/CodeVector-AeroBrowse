const LIMIT = 15;
let currentCategory = 'all';
let nextCursor = null;
let isLoading = false;
let productsLoadedCount = 0;
const loadedProductIds = new Set();

// DOM Elements
const productsGrid = document.getElementById('products-grid');
const btnLoadMore = document.getElementById('btn-load-more');
const endMessage = document.getElementById('end-message');
const statLatency = document.getElementById('stat-latency');
const statLoaded = document.getElementById('stat-loaded');
const categoryPills = document.getElementById('category-pills');
const btnSimulateBulk = document.getElementById('btn-simulate-bulk');
const formAddProduct = document.getElementById('form-add-product');
const selectCategory = document.getElementById('prod-category');
// Adjectives and nouns for bulk simulation
const MOCK_ADJECTIVES = ['Future', 'Hyper', 'Delta', 'Quantum', 'Nova', 'Cyber', 'Apex', 'Core', 'Vortex', 'Pulse'];
const MOCK_NOUNS = ['Tablet', 'Smartwatch', 'Drone', 'VR Goggles', 'Adapter', 'Earbuds', 'Backpack', 'Jacket', 'Router', 'Hub'];

function logMessage(text, type = 'system') {
  console.log(`[${type.toUpperCase()}] ${text}`);
}

function showSkeletons() {
  productsGrid.innerHTML = '';
  for (let i = 0; i < 6; i++) {
    const skeleton = document.createElement('div');
    skeleton.className = 'skeleton-card';
    productsGrid.appendChild(skeleton);
  }
}

function formatDate(dateStr) {
  const d = new Date(dateStr);
  const pad = (n) => String(n).padStart(2, '0');
  const ms = String(d.getMilliseconds()).padStart(3, '0');
  
  const dateVal = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const timeVal = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}.${ms}`;
  return { dateVal, timeVal };
}

/**
 * Fetch and build the category selectors
 */
async function loadCategories() {
  try {
    const response = await fetch('/api/categories');
    const data = await response.json();
    
    if (data.categories) {
      // 1. Populate the Pills
      data.categories.forEach(category => {
        // Pill filter
        const pill = document.createElement('button');
        pill.className = 'pill';
        pill.innerText = category;
        pill.dataset.category = category;
        pill.addEventListener('click', () => handleCategoryChange(category));
        categoryPills.appendChild(pill);

        // Form select
        const option = document.createElement('option');
        option.value = category;
        option.innerText = category;
        selectCategory.appendChild(option);
      });
      logMessage(`Fetched ${data.categories.length} product categories.`, 'success');
    }
  } catch (err) {
    logMessage(`Error loading categories: ${err.message}`, 'action');
  }
}

/**
 * Fetch products page based on current category and cursor
 */
async function fetchProducts(isNewCategory = false) {
  if (isLoading) return;
  isLoading = true;
  btnLoadMore.disabled = true;

  if (isNewCategory) {
    nextCursor = null;
    productsLoadedCount = 0;
    loadedProductIds.clear();
    statLoaded.innerText = '0';
    showSkeletons();
    endMessage.style.display = 'none';
    btnLoadMore.style.display = 'none';
  }

  try {
    let url = `/api/products?limit=${LIMIT}`;
    if (currentCategory !== 'all') {
      url += `&category=${encodeURIComponent(currentCategory)}`;
    }
    if (nextCursor) {
      url += `&cursor=${encodeURIComponent(nextCursor)}`;
    }

    logMessage(`Requesting page (limit=${LIMIT}, category=${currentCategory}, cursor=${nextCursor ? nextCursor.substring(0, 12) + '...' : 'none'})`, 'info');

    const res = await fetch(url);
    const data = await res.json();

    if (isNewCategory) {
      productsGrid.innerHTML = '';
    }

    const products = data.products || [];
    
    // Remove skeletons if we are appending
    const skeletons = productsGrid.querySelectorAll('.skeleton-card');
    skeletons.forEach(s => s.remove());

    if (products.length === 0 && isNewCategory) {
      productsGrid.innerHTML = '<div class="no-products">No products found.</div>';
      btnLoadMore.style.display = 'none';
    } else {
      let duplicateFound = false;
      products.forEach((product, idx) => {
        if (loadedProductIds.has(product.id)) {
          duplicateFound = true;
        }
        loadedProductIds.add(product.id);

        const card = document.createElement('div');
        card.className = 'product-card';
        // Cascade animation delay
        card.style.animationDelay = `${idx * 0.03}s`;

        const { dateVal, timeVal } = formatDate(product.created_at);

        card.innerHTML = `
          <div class="card-header">
            <span class="card-id">ID: ${product.id}</span>
            <span class="card-category">${product.category}</span>
          </div>
          <div class="card-body">
            <h3>${product.name}</h3>
          </div>
          <div class="card-footer">
            <div class="card-price">$${parseFloat(product.price).toFixed(2)}</div>
            <div class="card-time">
              <span>${dateVal}</span>
              <span>${timeVal}</span>
            </div>
          </div>
        `;
        productsGrid.appendChild(card);
      });

      const validatorStatus = document.getElementById('validator-status');
      const validatorText = validatorStatus.querySelector('.validator-text');
      if (duplicateFound) {
        validatorStatus.className = 'validator-card warning';
        validatorText.innerText = 'Duplicates Detected!';
      } else {
        validatorStatus.className = 'validator-card';
        validatorText.innerText = 'Pagination Stable (No Duplicates)';
      }

      productsLoadedCount += products.length;
      statLoaded.innerText = productsLoadedCount.toLocaleString();
      statLatency.innerText = `${data.meta.query_time_ms} ms`;

      nextCursor = data.next_cursor;
      
      if (data.has_more) {
        btnLoadMore.style.display = 'block';
        btnLoadMore.disabled = false;
      } else {
        btnLoadMore.style.display = 'none';
        if (productsLoadedCount > 0) {
          endMessage.style.display = 'block';
        }
      }

      logMessage(`Loaded ${products.length} products. (DB search time: ${data.meta.query_time_ms}ms)`, 'success');
    }
  } catch (err) {
    logMessage(`Error loading products: ${err.message}`, 'action');
  } finally {
    isLoading = false;
  }
}

/**
 * Handle switching category filter
 */
function handleCategoryChange(category) {
  if (currentCategory === category && nextCursor) return; // Prevent double click duplicate fetch
  currentCategory = category;

  // Update pill styles
  const pills = categoryPills.querySelectorAll('.pill');
  pills.forEach(pill => {
    if (pill.dataset.category === category) {
      pill.classList.add('active');
    } else {
      pill.classList.remove('active');
    }
  });

  logMessage(`Filtering category changed to: ${category}`, 'info');
  fetchProducts(true);
}

/**
 * Add a single product via form
 */
async function handleSingleProductSubmit(e) {
  e.preventDefault();

  const name = document.getElementById('prod-name').value.trim();
  const category = selectCategory.value;
  const price = parseFloat(document.getElementById('prod-price').value);

  if (!name || !category || isNaN(price)) return;

  logMessage(`Submitting new product "${name}"...`, 'info');

  try {
    const response = await fetch('/api/products', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ name, category, price })
    });

    const data = await response.json();

    if (response.ok) {
      logMessage(`Inserted product successfully! Assigned ID: ${data.product.id}`, 'success');
      logMessage(`Note: Product went to the top of the timeline. The current scroll cursor remains unaffected.`, 'system');
      formAddProduct.reset();
    } else {
      logMessage(`Server Error: ${data.error}`, 'action');
    }
  } catch (err) {
    logMessage(`Error inserting product: ${err.message}`, 'action');
  }
}

/**
 * Bulk simulate 50 new products insertions
 */
async function handleBulkSimulation() {
  btnSimulateBulk.disabled = true;
  const targetCategory = currentCategory === 'all' ? 'Electronics' : currentCategory;
  const feedbackEl = document.getElementById('simulator-feedback');
  feedbackEl.style.display = 'none';
  
  logMessage(`Simulating injection of 50 new products in category "${targetCategory}"...`, 'info');

  const promises = [];
  for (let i = 1; i <= 50; i++) {
    const name = `${MOCK_ADJECTIVES[Math.floor(Math.random() * MOCK_ADJECTIVES.length)]} ${MOCK_NOUNS[Math.floor(Math.random() * MOCK_NOUNS.length)]} (Simulated #${i})`;
    const price = parseFloat((Math.random() * 800 + 20).toFixed(2));
    
    // Fire concurrent insertions
    promises.push(
      fetch('/api/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, category: targetCategory, price })
      }).then(r => r.json())
    );
  }

  try {
    const results = await Promise.all(promises);
    const successfullyAdded = results.filter(r => r.message).length;
    
    feedbackEl.style.display = 'block';
    feedbackEl.innerHTML = `⚡ <strong>Injected ${successfullyAdded} items</strong> at the top of the DB.<br>Click <strong>"Load More"</strong> to verify pagination integrity!`;
    
    logMessage(`Successfully injected ${successfullyAdded} products into the database at the top!`, 'success');
    logMessage(`Pagination Demo explanation:`, 'system');
    logMessage(`1. The 50 items are now at the TOP of the feed.`, 'info');
    logMessage(`2. Since we paginate with CURSOR, click 'Load More' below.`, 'info');
    logMessage(`3. You will NOT see duplicates or miss any old products!`, 'success');
  } catch (err) {
    logMessage(`Error simulating bulk insertions: ${err.message}`, 'action');
  } finally {
    btnSimulateBulk.disabled = false;
  }
}

// Event Listeners
btnLoadMore.addEventListener('click', () => fetchProducts(false));
formAddProduct.addEventListener('submit', handleSingleProductSubmit);
btnSimulateBulk.addEventListener('click', handleBulkSimulation);

// Initial Load
document.addEventListener('DOMContentLoaded', () => {
  // Bind "All" pill listener
  const allPill = categoryPills.querySelector('[data-category="all"]');
  allPill.addEventListener('click', () => handleCategoryChange('all'));

  loadCategories();
  fetchProducts(true);
});
