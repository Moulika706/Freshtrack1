const API_URL = 'http://127.0.0.1:3000/api';

// DOM Elements
const inventoryTable = document.querySelector('#inventoryTable tbody');
const categoryFilter = document.getElementById('categoryFilter');
const statusFilter = document.getElementById('statusFilter');

const aiAlertPanel = document.getElementById('aiAlertPanel');
const alertsContainer = document.getElementById('alertsContainer');
const dashboardCriticalContainer = document.getElementById('dashboardCriticalContainer');
const slowMovingList = document.getElementById('slowMovingList');

const statTotal = document.getElementById('statTotal');
const statExpiring = document.getElementById('statExpiring');
const statCritical = document.getElementById('statCritical');
const statExpired = document.getElementById('statExpired');

const headerTitle = document.getElementById('headerTitle');
const headerSubtitle = document.getElementById('headerSubtitle');

let allProducts = [];

// Sidebar Navigation Logic
const navItems = document.querySelectorAll('#sidebarNav li');
const views = document.querySelectorAll('.view-section');

const viewTitles = {
    'view-dashboard': { title: 'Dashboard Overview', sub: 'High-level metrics and urgent action items.' },
    'view-inventory': { title: 'Inventory Catalog', sub: 'Full list of loaded products with active expiry statuses.' },
    'view-alerts': { title: 'AI Alerts', sub: 'Claude-powered actionable strategies for your expiring products.' },
    'view-analytics': { title: 'Predictive Analytics', sub: 'Historical data insights driving your store operations.' }
};

navItems.forEach(item => {
    item.addEventListener('click', () => {
        // Toggle Active Class
        navItems.forEach(n => n.classList.remove('active'));
        item.classList.add('active');

        // Hide all views, display targeted
        const targetView = item.getAttribute('data-target');
        views.forEach(v => v.classList.remove('active'));
        document.getElementById(targetView).classList.add('active');

        // Update Headers
        if (viewTitles[targetView]) {
            headerTitle.textContent = viewTitles[targetView].title;
            headerSubtitle.textContent = viewTitles[targetView].sub;
        }
    });
});

// Initialize Dashboard Data
async function initDashboard() {
    await fetchProducts();
    await fetchAlerts();
    await fetchSalesInsights();
}

// Fetch Inventory DB
async function fetchProducts() {
    try {
        const res = await fetch(`${API_URL}/products`);
        allProducts = await res.json();
        updateStats();
        renderTable();
        if (typeof renderCharts === 'function') setTimeout(renderCharts, 200); // Give canvas time to size
    } catch (err) {
        console.error("Failed to fetch products", err);
    }
}

function updateStats() {
    let ok = 0, exp = 0, crit = 0, expired = 0;
    allProducts.forEach(p => {
        if (p.status === 'OK') ok++;
        else if (p.status === 'Expiring Soon') exp++;
        else if (p.status === 'Critical') crit++;
        else if (p.status === 'Expired') expired++;
    });

    statTotal.textContent = allProducts.length;
    statExpiring.textContent = exp;
    statCritical.textContent = crit;
    statExpired.textContent = expired;
}

function renderTable() {
    const catF = categoryFilter.value;
    const statF = statusFilter.value;

    const filtered = allProducts.filter(p => {
        return (catF === '' || p.category === catF) &&
               (statF === '' || p.status === statF);
    });

    inventoryTable.innerHTML = '';
    
    filtered.forEach(p => {
        const tr = document.createElement('tr');
        
        let badgeClass = 'badge-ok';
        if (p.status === 'Expiring Soon') badgeClass = 'badge-mild';
        else if (p.status === 'Critical') badgeClass = 'badge-critical';
        else if (p.status === 'Expired') badgeClass = 'badge-expired';

        tr.innerHTML = `
            <td>
                <div style="font-weight:600">${p.name}</div>
                <div style="font-size:0.75rem; color:#64748b">${p.product_id}</div>
            </td>
            <td>${p.category}</td>
            <td>${p.quantity_in_stock}</td>
            <td>${new Date(p.expiry_date).toLocaleDateString()}</td>
            <td><span class="badge ${badgeClass}">${p.status}</span></td>
            <td><button class="btn btn-outline" style="padding:0.25rem 0.75rem; font-size:0.8rem; border-color:#cbd5e1;" onclick="openSellModal('${p.product_id}', '${p.name.replace(/'/g, "\\'")}', ${p.quantity_in_stock})">Sell</button></td>
        `;
        inventoryTable.appendChild(tr);
    });
}

// Filters listeners
categoryFilter.addEventListener('change', renderTable);
statusFilter.addEventListener('change', renderTable);

// Fetch AI Alerts
async function fetchAlerts() {
    try {
        const res = await fetch(`${API_URL}/products/alerts`);
        const alerts = await res.json();

        alertsContainer.innerHTML = '';
        dashboardCriticalContainer.innerHTML = '';
        
        if (alerts.length === 0) {
            alertsContainer.innerHTML = '<div style="text-align:center;color:#64748b;padding:2rem;">No items pending AI Analysis right now.</div>';
            dashboardCriticalContainer.innerHTML = '<p style="color:#64748b; font-size:0.9rem;">No critical items currently.</p>';
            return;
        }

        alerts.forEach(alert => {
            let badgeClass = 'badge-mild';
            if (alert.severity === 'Moderate') badgeClass = 'badge-moderate';
            if (alert.severity === 'Critical') badgeClass = 'badge-critical';

            const html = `
                <div class="alert-item" style="border-left: 4px solid ${alert.severity==='Critical' ? '#ef4444' : '#f59e0b'}">
                    <div class="alert-top">
                        <div>
                            <div class="alert-title">${alert.name}</div>
                            <div class="alert-meta">
                                <span><i class="fa-solid fa-boxes-stacked"></i> ${alert.currentStock} stock</span>
                                <span><i class="fa-solid fa-clock"></i> ${alert.daysRemaining} days left</span>
                                <span><i class="fa-solid fa-money-bill-trend-up"></i> ${alert.avgDailySales} units avg/day</span>
                            </div>
                        </div>
                        <span class="badge ${badgeClass}"><i class="fa-solid fa-calculator"></i> Surplus: ${alert.surplus} (${(alert.surplusPercentage * 100).toFixed(0)}%) - ${alert.severity}</span>
                    </div>
                    <div class="ai-suggestion-box">
                        <strong>AI Recommended Strategies:</strong><br>
                        ${alert.aiSuggestions}
                    </div>
                </div>
            `;
            
            alertsContainer.insertAdjacentHTML('beforeend', html);
            if (alert.severity === 'Critical') {
                dashboardCriticalContainer.insertAdjacentHTML('beforeend', html);
            }
        });
        
        if (dashboardCriticalContainer.innerHTML === '') {
            dashboardCriticalContainer.innerHTML = '<p style="color:#64748b; font-size:0.9rem;">No *Critical* severity items found. See AI Alerts tab for others.</p>';
        }

    } catch (err) {
        console.error("Failed to fetch AI alerts", err);
        alertsContainer.innerHTML = '<div style="color:#ef4444;padding:2rem;">Failed to connect to backend for AI Alerts.</div>';
    }
}

// Fetch Analytics & Render Charts
async function fetchSalesInsights() {
    try {
        const res = await fetch(`${API_URL}/sales/insights`);
        const data = await res.json();
        
        slowMovingList.innerHTML = '';
        if(!data.slowMoving || data.slowMoving.length === 0) {
           slowMovingList.innerHTML = '<li class="slow-item" style="color:#64748b;">No analytics logged yet.</li>';
           return;
        }

        data.slowMoving.forEach((item, idx) => {
            slowMovingList.innerHTML += `
                <li class="slow-item">
                    <span><strong>${idx + 1}.</strong> ${item.product_name}</span>
                    <span style="color:#ef4444; font-weight:600;">${item.total_units_sold} total units sold</span>
                </li>
            `;
        });
    } catch (err) {
        console.error("Failed to fetch sales insights", err);
    }
}

let categoryChartInstance = null;
let valueChartInstance = null;

function renderCharts() {
    if (categoryChartInstance) categoryChartInstance.destroy();
    if (valueChartInstance) valueChartInstance.destroy();

    const catCounts = {};
    const catValues = {};

    allProducts.forEach(p => {
        catCounts[p.category] = (catCounts[p.category] || 0) + p.quantity_in_stock;
        catValues[p.category] = (catValues[p.category] || 0) + (p.quantity_in_stock * (p.selling_price || 0));
    });

    const labels = Object.keys(catCounts);
    const bgColors = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4'];
    
    Chart.defaults.font.family = "'Inter', sans-serif";

    // Chart 1: Stock volume by Category
    const ctx1 = document.getElementById('categoryChart').getContext('2d');
    categoryChartInstance = new Chart(ctx1, {
        type: 'doughnut',
        data: {
            labels,
            datasets: [{
                data: Object.values(catCounts),
                backgroundColor: bgColors,
                borderWidth: 0
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { position: 'right' }
            }
        }
    });

    // Chart 2: Inventory value Line/Bar
    const ctx2 = document.getElementById('valueChart').getContext('2d');
    valueChartInstance = new Chart(ctx2, {
        type: 'bar',
        data: {
            labels,
            datasets: [{
                label: 'Combined Potential Value ($)',
                data: Object.values(catValues),
                backgroundColor: '#3b82f6',
                borderRadius: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                y: { beginAtZero: true }
            }
        }
    });
}

// RESET DB Action
document.getElementById('resetDataBtn').addEventListener('click', async () => {
    if(confirm("Are you sure you want to WIPE all products data? This is useful for demonstrating the UI empty state before an upload mock.")) {
        try {
            const res = await fetch(`${API_URL}/products/reset`, { method: 'DELETE' });
            if(res.ok) {
                alert("Database erased completely! Ready for upload demo.");
                initDashboard(); // Re-fetch all empty lists
                document.querySelector('[data-target="view-dashboard"]').click(); // Go back to dashboard
            }
        } catch(e) {
            alert('Crash while erasing DB: ' + e.message);
        }
    }
});

// Modal Elements Logic
const addStockBtn = document.getElementById('addStockBtn');
const uploadCsvBtn = document.getElementById('uploadCsvBtn');
const addStockModal = document.getElementById('addStockModal');
const uploadModal = document.getElementById('uploadModal');
const sellModal = document.getElementById('sellModal');

const closeAddModal = document.getElementById('closeAddModal');
const closeUploadModal = document.getElementById('closeUploadModal');
const closeSellModal = document.getElementById('closeSellModal');

addStockBtn.onclick = () => addStockModal.style.display = 'flex';
uploadCsvBtn.onclick = () => uploadModal.style.display = 'flex';

closeAddModal.onclick = () => addStockModal.style.display = 'none';
closeUploadModal.onclick = () => uploadModal.style.display = 'none';
closeSellModal.onclick = () => sellModal.style.display = 'none';

window.onclick = (e) => {
    if (e.target == addStockModal) addStockModal.style.display = 'none';
    if (e.target == uploadModal) uploadModal.style.display = 'none';
    if (e.target == sellModal) sellModal.style.display = 'none';
};

// Global function to trigger POS sell modal
window.openSellModal = function(id, name, maxQty) {
    document.getElementById('sellModalTitle').textContent = `Sell: ${name}`;
    document.getElementById('fmSellId').value = id;
    document.getElementById('fmSellQty').max = maxQty;
    document.getElementById('fmSellQty').value = "";
    sellModal.style.display = 'flex';
};

// Sell Confirm Form mapping
document.getElementById('sellForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('fmSellId').value;
    const qty = document.getElementById('fmSellQty').value;
    
    try {
        const res = await fetch(`${API_URL}/products/${id}/sell`, {
            method: 'PUT',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({ quantity: qty })
        });
        if(res.ok) {
            sellModal.style.display = 'none';
            initDashboard();
        } else {
            const err = await res.json();
            alert("Error: " + err.error);
        }
    } catch(err) {
        alert("Failed to submit sale.");
    }
});

// Add Stock Form POST Mapping
document.getElementById('addStockForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = {
        product_id: document.getElementById('fmId').value,
        name: document.getElementById('fmName').value,
        category: document.getElementById('fmCategory').value,
        quantity_in_stock: document.getElementById('fmQty').value,
        selling_price: document.getElementById('fmPrice').value,
        expiry_date: document.getElementById('fmExpiry').value,
        alert_threshold_days: document.getElementById('fmThreshold').value,
    };

    try {
        const res = await fetch(`${API_URL}/products`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });
        
        if (res.ok) {
            alert("Product successfully injected into MongoDB!");
            addStockModal.style.display = 'none';
            document.getElementById('addStockForm').reset();
            initDashboard();
        } else {
            const error = await res.json();
            alert("Mongoose Validation Error: " + error.error);
        }
    } catch (err) {
        console.error(err);
        alert("Network Error inserting stock.");
    }
});

// Upload CSV Form POST Mapping
document.getElementById('uploadForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fileField = document.getElementById('csvFile');
    const statusDiv = document.getElementById('uploadStatus');
    
    if (fileField.files.length === 0) return;

    const formData = new FormData();
    formData.append('file', fileField.files[0]);

    statusDiv.style.color = '#3b82f6';
    statusDiv.textContent = "Uploading and parsing columns... Please wait.";

    try {
        const res = await fetch(`${API_URL}/products/upload`, {
            method: 'POST',
            body: formData
        });
        
        if (res.ok) {
            const data = await res.json();
            statusDiv.style.color = '#10b981';
            statusDiv.textContent = `Success! Upserted ${data.count} items.`;
            setTimeout(() => {
                uploadModal.style.display = 'none';
                statusDiv.textContent = "";
                document.getElementById('uploadForm').reset();
                initDashboard();
                document.querySelector('[data-target="view-inventory"]').click(); // Jump to inventory to show it
            }, 1000);
        } else {
            const errText = await res.text();
            let parsed;
            try { parsed = JSON.parse(errText); } catch(e) {}
            statusDiv.style.color = '#ef4444';
            statusDiv.textContent = "Backend Error: " + (parsed ? parsed.error : errText).substring(0, 100);
        }
    } catch (err) {
        console.error(err);
        statusDiv.style.color = '#ef4444';
        statusDiv.textContent = "Network Error Details: " + err.message;
    }
});

// Boot Default View Content
initDashboard();
