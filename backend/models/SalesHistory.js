const mongoose = require('mongoose');

const SalesHistorySchema = new mongoose.Schema({
  product_id: { type: String, required: true },
  product_name: { type: String, required: true },
  category: { type: String, required: true },
  date: { type: Date, required: true },
  units_sold: { type: Number, required: true },
  revenue: { type: Number, required: true },
  discount_applied: { type: Boolean, default: false }
});

module.exports = mongoose.model('SalesHistory', SalesHistorySchema);
