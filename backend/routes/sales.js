const express = require('express');
const router = express.Router();
const SalesHistory = require('../models/SalesHistory');

router.get('/insights', async (req, res) => {
    try {
        // Aggregate to find bottom 5 slow moving products
        const slowMoving = await SalesHistory.aggregate([
            {
                $group: {
                    _id: "$product_id",
                    product_name: { $first: "$product_name" },
                    total_units_sold: { $sum: "$units_sold" },
                    total_revenue: { $sum: "$revenue" }
                }
            },
            { $sort: { total_units_sold: 1 } },
            { $limit: 5 }
        ]);

        res.json({ slowMoving });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
