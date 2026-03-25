const fs = require('fs');
const path = require('path');

// Write a dummy csv
const csvContent = "product_id,name,category,quantity_in_stock,selling_price,expiry_date,alert_threshold_days,avg_daily_sales\nTEST_001,Test,Dairy,10,1,2025-01-01,3,1\n";
fs.writeFileSync('dummy.csv', csvContent);

async function testUpload() {
    console.log("Starting test upload...");
    const formData = new FormData();
    const fileBlob = new Blob([fs.readFileSync('dummy.csv')], { type: 'text/csv' });
    formData.append('file', fileBlob, 'dummy.csv');

    try {
        const res = await fetch('http://127.0.0.1:3000/api/products/upload', {
            method: 'POST',
            body: formData
        });
        const text = await res.text();
        console.log("Status:", res.status);
        console.log("Response:", text);
    } catch (err) {
        console.error("Fetch Error:", err);
    }
}

testUpload();
