const express = require('express');
const router = express.Router();
const multer  = require('multer');
const csv = require('csvtojson');
const Product = require('../models/Product');
const { getAlertsForProduct } = require('../utils/alertEngine');

const upload = multer({ dest: 'uploads/' });

// Get all products
router.get('/', async (req, res) => {
  try {
    const products = await Product.find();
    
    // We update statuses dynamically based on current date
    const updatedProducts = [];
    for (let product of products) {
      if (product.expiry_date) {
        const daysToExpiry = Math.ceil((new Date(product.expiry_date) - new Date()) / (1000 * 60 * 60 * 24));
        let newStatus = 'OK';
        
        if (daysToExpiry < 0) {
          newStatus = 'Expired';
        } else if (daysToExpiry <= product.alert_threshold_days) {
          // If it's within threshold, let alert engine determine criticality
          const alert = await getAlertsForProduct(product);
          if (alert && alert.surplusPercentage > 0.5) {
             newStatus = 'Critical';
          } else {
             newStatus = 'Expiring Soon';
          }
        }
        
        if (product.status !== newStatus) {
            product.status = newStatus;
            await product.save();
        }
      }
      updatedProducts.push(product);
    }
    
    res.json(updatedProducts);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get alerts for returning dashboard
router.get('/alerts', async (req, res) => {
    try {
        const products = await Product.find({ status: { $in: ['Expiring Soon', 'Critical'] } });
        const alerts = [];
        for (let product of products) {
            const alertInfo = await getAlertsForProduct(product);
            if (alertInfo) alerts.push(alertInfo);
        }
        res.json(alerts);
    } catch(err) {
        res.status(500).json({ error: err.message });
    }
});

// Add new product
router.post('/', async (req, res) => {
  try {
    const product = new Product(req.body);
    await product.save();
    res.status(201).json(product);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Upload CSV/Excel
router.post('/upload', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
    
    const jsonArray = await csv().fromFile(req.file.path);
    
    // Map existing columns to MongoDB schema if there are slight changes
    const mappedProducts = jsonArray.map(item => ({
        product_id: item.product_id,
        name: item.name,
        category: item.category,
        brand: item.brand,
        sku: item.sku,
        quantity_in_stock: item.quantity_in_stock ? Number(item.quantity_in_stock) : 0,
        unit: item.unit,
        purchase_price: item.purchase_price ? Number(item.purchase_price) : undefined,
        selling_price: item.selling_price ? Number(item.selling_price) : undefined,
        expiry_date: new Date(item.expiry_date),
        manufactured_date: item.manufactured_date ? new Date(item.manufactured_date) : undefined,
        alert_threshold_days: item.alert_threshold_days ? Number(item.alert_threshold_days) : 0,
        batch_number: item.batch_number,
        supplier: item.supplier,
        location_in_store: item.location_in_store,
        avg_daily_sales: Number(item.avg_daily_sales) || 0
    }));

    const bulkOps = mappedProducts.map(p => ({
        updateOne: {
            filter: { product_id: p.product_id },
            update: { $set: p },
            upsert: true
        }
    }));
    await Product.bulkWrite(bulkOps);
    
    res.status(200).json({ message: 'Upload successful', count: mappedProducts.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const SalesHistory = require('../models/SalesHistory');

// Record Sale (Deduct Stock & Append to Sales Log)
router.put('/:id/sell', async (req, res) => {
    try {
        const product = await Product.findOne({ product_id: req.params.id });
        if (!product) return res.status(404).json({ error: 'Product not found' });
        
        const qty = Number(req.body.quantity);
        if (isNaN(qty) || qty <= 0) return res.status(400).json({ error: 'Invalid quantity' });
        
        if (product.quantity_in_stock < qty) return res.status(400).json({ error: 'Not enough stock to deduct requested amount!' });
        
        // 1. Deduct from Main Inventory
        product.quantity_in_stock -= qty;
        await product.save();

        // 2. Append to Sales History for Analytics Tracking
        const newSale = new SalesHistory({
            product_id: product.product_id,
            product_name: product.name,
            category: product.category,
            date: new Date(),
            units_sold: qty,
            revenue: qty * (product.selling_price || 0),
            discount_applied: false
        });
        await newSale.save();

        res.json({ message: 'Stock updated and sale recorded successfully', remaining: product.quantity_in_stock });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Reset Database
router.delete('/reset', async (req, res) => {
    try {
        await Product.deleteMany({});
        res.status(200).json({ message: 'All products removed.' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
