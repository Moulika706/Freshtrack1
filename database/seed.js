require('dotenv').config();
const mongoose = require('mongoose');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const Product = require('../backend/models/Product');
const SalesHistory = require('../backend/models/SalesHistory');

const MONGODB_URI = process.env.MONGODB_URI;

if (!MONGODB_URI) {
    console.error("MONGODB_URI is not set in .env!");
    process.exit(1);
}

const CATEGORIES = ['Dairy', 'Juices & Beverages', 'Packaged Snacks & Biscuits', 'Canned Goods', 'Produce', 'Meat'];

// Helper to generate random dates within range
function randomDate(start, end) {
    return new Date(start.getTime() + Math.random() * (end.getTime() - start.getTime()));
}

async function seedData() {
    try {
        await mongoose.connect(MONGODB_URI);
        console.log("Connected to MongoDB Atlas.");

        // Clear existing
        await Product.deleteMany({});
        await SalesHistory.deleteMany({});
        console.log("Cleared existing data.");

        const products = [];
        
        // Generate 50 general products
        for (let i = 1; i <= 50; i++) {
            const category = CATEGORIES[i % CATEGORIES.length];
            const threshold = category === 'Dairy' ? 3 : category === 'Juices & Beverages' ? 5 : category === 'Packaged Snacks & Biscuits' ? 7 : 14;
            
            // Random expiry date between 10 to 60 days from now
            const expiryDate = new Date();
            expiryDate.setDate(expiryDate.getDate() + 10 + Math.floor(Math.random() * 50));

            products.push({
                product_id: `PRD${String(i).padStart(3, '0')}`,
                name: `${category} Item ${i}`,
                category,
                quantity_in_stock: Math.floor(Math.random() * 200) + 50, // 50-250
                selling_price: Number((Math.random() * 20 + 2).toFixed(2)),
                expiry_date: expiryDate,
                alert_threshold_days: threshold,
                avg_daily_sales: Math.floor(Math.random() * 10) + 2
            });
        }

        // Add 3-4 products expiring in 1-3 days to trigger demo immediately
        products.push({
            product_id: `PRDDEMO1`,
            name: `Demo Critical Milk`,
            category: 'Dairy',
            quantity_in_stock: 120,
            selling_price: 3.5,
            expiry_date: new Date(new Date().getTime() + (2 * 24 * 60 * 60 * 1000)), // 2 days
            alert_threshold_days: 3,
            avg_daily_sales: 12 // 12*2 = 24 natural, 120 stock -> critical surplus
        });

        products.push({
            product_id: `PRDDEMO2`,
            name: `Demo Moderate Juice`,
            category: 'Juices & Beverages',
            quantity_in_stock: 40,
            selling_price: 5.0,
            expiry_date: new Date(new Date().getTime() + (3 * 24 * 60 * 60 * 1000)), // 3 days
            alert_threshold_days: 5,
            avg_daily_sales: 8 // 8*3 = 24 natural, 40 stock -> moderate surplus
        });

        products.push({
            product_id: `PRDDEMO3`,
            name: `Demo Mild Snacks`,
            category: 'Packaged Snacks & Biscuits',
            quantity_in_stock: 35,
            selling_price: 2.5,
            expiry_date: new Date(new Date().getTime() + (3 * 24 * 60 * 60 * 1000)), // 3 days
            alert_threshold_days: 7,
            avg_daily_sales: 10 // 10*3 = 30 natural, 35 stock -> mild surplus
        });

        products.push({
            product_id: `PRDDEMO4`,
            name: `Demo OK Canned Beans`,
            category: 'Canned Goods',
            quantity_in_stock: 200,
            selling_price: 1.5,
            expiry_date: new Date(new Date().getTime() + (10 * 24 * 60 * 60 * 1000)), // 10 days
            alert_threshold_days: 14,
            avg_daily_sales: 4 // Alert threshold is 14 days, so alerts will trigger, but it's 10 days left
        });

        await Product.insertMany(products);
        console.log("Inserted 54 products.");

        // Generate 90 days sales history
        const salesData = [];
        const ninetyDaysAgo = new Date();
        ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);

        for (let p of products) {
            let currentDate = new Date(ninetyDaysAgo);
            for (let day = 0; day < 90; day++) {
                // Variation logic
                const isWeekend = currentDate.getDay() === 0 || currentDate.getDay() === 6;
                let unitsSold = isWeekend ? p.avg_daily_sales * 1.5 : p.avg_daily_sales * 0.8;
                // Add some random noise +/- 30%
                unitsSold = Math.floor(unitsSold * (0.7 + Math.random() * 0.6));
                
                salesData.push({
                    product_id: p.product_id,
                    product_name: p.name,
                    category: p.category,
                    date: new Date(currentDate),
                    units_sold: Math.max(0, unitsSold),
                    revenue: Math.max(0, unitsSold) * p.selling_price,
                    discount_applied: Math.random() > 0.8 // 20% time discount applied
                });

                currentDate.setDate(currentDate.getDate() + 1);
            }
        }

        // Insert iteratively to avoid memory cap on massive inserts, although ~4800 is fine
        await SalesHistory.insertMany(salesData);
        console.log(`Inserted ${salesData.length} sales history documents to MongoDB.`);

        // --- Export to SQLite freshen.db ---
        console.log("Exporting to SQLite...");
        const dbPath = path.join(__dirname, 'freshtrack.db');
        const db = new sqlite3.Database(dbPath);

        db.serialize(() => {
            db.run(`DROP TABLE IF EXISTS products`);
            db.run(`DROP TABLE IF EXISTS sales_history`);
            
            db.run(`CREATE TABLE products (
                product_id TEXT PRIMARY KEY,
                name TEXT,
                category TEXT,
                quantity_in_stock INTEGER,
                selling_price REAL,
                expiry_date TEXT,
                alert_threshold_days INTEGER,
                avg_daily_sales REAL
            )`);

            db.run(`CREATE TABLE sales_history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                product_id TEXT,
                product_name TEXT,
                category TEXT,
                date TEXT,
                units_sold INTEGER,
                revenue REAL,
                discount_applied INTEGER
            )`);

            const prodStmt = db.prepare("INSERT INTO products VALUES (?, ?, ?, ?, ?, ?, ?, ?)");
            products.forEach(p => {
                prodStmt.run(p.product_id, p.name, p.category, p.quantity_in_stock, p.selling_price, p.expiry_date.toISOString(), p.alert_threshold_days, p.avg_daily_sales);
            });
            prodStmt.finalize();

            const salesStmt = db.prepare("INSERT INTO sales_history (product_id, product_name, category, date, units_sold, revenue, discount_applied) VALUES (?, ?, ?, ?, ?, ?, ?)");
            salesData.forEach(s => {
                salesStmt.run(s.product_id, s.product_name, s.category, s.date.toISOString(), s.units_sold, s.revenue, s.discount_applied ? 1 : 0);
            });
            salesStmt.finalize();
        });

        db.close(async (err) => {
            if (err) console.error(err);
            else console.log("SQLite export successful.");
            await mongoose.connection.close();
            process.exit(0);
        });

    } catch (err) {
        console.error("Seeding failed:", err);
        process.exit(1);
    }
}

seedData();
