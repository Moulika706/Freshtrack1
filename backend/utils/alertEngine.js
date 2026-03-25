const SalesHistory = require('../models/SalesHistory');
const { generateSuggestions } = require('./suggestionEngine');

async function getAlertsForProduct(product) {
    if (!product.expiry_date) return null;

    const daysRemaining = Math.ceil((new Date(product.expiry_date) - new Date()) / (1000 * 60 * 60 * 24));
    
    // Only process if within alert threshold
    if (daysRemaining > product.alert_threshold_days && daysRemaining >= 0) return null;
    if (daysRemaining < 0) return null; // Expired

    // Calculate projected natural sales using past 30 days
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const recentSales = await SalesHistory.aggregate([
        { $match: { product_id: product.product_id, date: { $gte: thirtyDaysAgo } } },
        {
            $group: {
                _id: null,
                totalUnits: { $sum: "$units_sold" },
                count: { $sum: 1 }
            }
        }
    ]);

    // Average daily over last 30 days
    let avgDaily = product.avg_daily_sales || 0;
    if (recentSales.length > 0) {
        avgDaily = recentSales[0].totalUnits / Math.max(recentSales[0].count, 1);
    }

    const projectedNaturalSales = Math.floor(avgDaily * daysRemaining);
    const surplus = product.quantity_in_stock - projectedNaturalSales;
    
    let severity = 'OK';
    const surplusPercentage = surplus / product.quantity_in_stock;

    if (surplus > 0) {
        if (surplusPercentage < 0.2) severity = 'Mild';
        else if (surplusPercentage < 0.5) severity = 'Moderate';
        else severity = 'Critical';
        
        // Context to send to AI
        const context = {
            productName: product.name,
            category: product.category,
            currentStock: product.quantity_in_stock,
            daysRemaining,
            projectedNaturalSales,
            surplus,
            avgDailySales: avgDaily.toFixed(1),
            surplusPercentage: (surplusPercentage * 100).toFixed(1) + '%'
        };

        const aiSuggestions = await generateSuggestions(context);

        return {
            product_id: product.product_id,
            name: product.name,
            daysRemaining,
            currentStock: product.quantity_in_stock,
            avgDailySales: avgDaily.toFixed(1),
            projectedNaturalSales,
            surplus,
            severity,
            surplusPercentage,
            aiSuggestions
        };
    }

    return null;
}

module.exports = { getAlertsForProduct };
