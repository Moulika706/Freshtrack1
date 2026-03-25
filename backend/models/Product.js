const mongoose = require('mongoose');

const ProductSchema = new mongoose.Schema({
  product_id: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  category: { type: String, required: true },
  brand: { type: String },
  sku: { type: String },
  quantity_in_stock: { type: Number, required: true, default: 0 },
  unit: { type: String },
  purchase_price: { type: Number },
  selling_price: { type: Number },
  expiry_date: { type: Date, required: true },
  manufactured_date: { type: Date },
  alert_threshold_days: { type: Number, required: true },
  batch_number: { type: String },
  supplier: { type: String },
  location_in_store: { type: String },
  status: { type: String, enum: ['OK', 'Expiring Soon', 'Critical', 'Expired'], default: 'OK' },
  avg_daily_sales: { type: Number, default: 0 }
}, { timestamps: true });

module.exports = mongoose.model('Product', ProductSchema);
