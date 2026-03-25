const { Anthropic } = require('@anthropic-ai/sdk');

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY || 'dummy_key', // From .env
});

async function generateSuggestions(context) {
    const prompt = `
You are a retail inventory analyst for a grocery supermarket. 
You are given a product that is close to its expiry date along with its sales history data. Generate 3 specific, actionable suggestions to sell this stock before it expires. Reference the actual numbers in your suggestions. Be concise, practical, and prioritize minimizing revenue loss.

Product Context:
Name: ${context.productName}
Category: ${context.category}
Current Stock: ${context.currentStock} units
Days remaining until expiry: ${context.daysRemaining} days
Average Daily Sales: ${context.avgDailySales} units/day
Projected Natural Sales before expiry: ${context.projectedNaturalSales} units
Surplus: ${context.surplus} units (${context.surplusPercentage} of stock)
`;

    try {
        const response = await anthropic.messages.create({
            model: 'claude-sonnet-4-5',
            max_tokens: 400,
            temperature: 0.2, // Low temperature for more analytical/factual response
            system: "You are a retail inventory analyst.",
            messages: [
                { role: 'user', content: prompt }
            ]
        });

        return response.content[0].text;
    } catch (error) {
        console.error("Error calling Claude API:", error.message);
        // Fallback suggestions if API fails or no key
        return `1. Apply immediate discount.\n2. Move ${context.surplus} surplus units to front display.\n3. Instruct staff to push product since ${context.daysRemaining} days left. (Fallback generated)`;
    }
}

module.exports = { generateSuggestions };
