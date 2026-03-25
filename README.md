# FreshTrack Tracker

## Tech Stack
Node.js, Express, MongoDB, Anthropic Claude API, Vanilla JS, HTML/CSS.

## Prerequisites
- Node.js (v16+)
- MongoDB Atlas Account
- Anthropic Claude API Key

## Setup
1. Clone or copy these files into a directory.
2. Run `npm install` to install dependencies.
3. Rename `.env.example` to `.env` and fill in:
   - `MONGODB_URI` (your Atlas connection string)
   - `ANTHROPIC_API_KEY` (Claude API key)

## Database Seeding
To inject generating 50+ products, synthetic 90-day sales history, and critical expiries directly into MongoDB and mirror to a local SQLite `database/freshtrack.db` file:
```bash
node database/seed.js
```

## Running the App
Start the Express server:
```bash
node backend/server.js
```
Then simple open `frontend/index.html` in your web browser. Or, you can serve the frontend folder with any static file server (e.g., `npx serve frontend`).

## Features
- AI-Generated Actionable Suggestions via Claude-Sonnet-4-5
- CSV/Excel Import mappings into MongoDB
- Manual entry Add-Stock dashboard
- Beautiful light mode rich aesthetic UI
