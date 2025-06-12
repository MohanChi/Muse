# MUSE Discussion Room

A real-time voice chat application with AI-powered language learning features.

## What it does

- Record speech and get AI feedback
- Real-time chat with other users
- Three AI modes: ESL Rephrasing, Speech Simplification, Cross-Cultural Communication

## Quick Start

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Create .env file**
   ```
   OPENAI_API_KEY=your_openai_api_key_here
   ```

3. **Start all services**
   ```bash
   npm run dev
   ```

4. **Open in browser**
   - Go to `http://localhost:3000`

## What runs

- React app on port 3000
- WebSocket server on port 8080  
- Python API on port 5001

## How to use

1. Enter your name
2. Click a button (A, B, or C)
3. Speak when recording starts
4. Click the same button to stop
5. Get AI feedback and share with others

## Features

- **Button A**: ESL grammar correction
- **Button B**: Speech simplification  
- **Button C**: Cross-cultural communication styles
- Real-time messaging between users
- Works on desktop and mobile

## Requirements

- Node.js
- Python 3.7+
- OpenAI API key
- Chrome or Edge browser (for speech recognition)

## Files

- `src/App.js` - Main React app
- `server.js` - WebSocket server
- `api_server.py` - Python API with OpenAI