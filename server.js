const WebSocket = require('ws');
const http = require('http');

// Create HTTP server
const server = http.createServer();

// Create WebSocket server
const wss = new WebSocket.Server({ server });

// Store connected clients and their info
const clients = new Map();

// Broadcast message to all connected clients except sender
function broadcast(message, excludeClient = null) {
  const messageStr = JSON.stringify(message);
  
  wss.clients.forEach(client => {
    if (client !== excludeClient && client.readyState === WebSocket.OPEN) {
      client.send(messageStr);
    }
  });
}

// Send message to specific client
function sendToClient(client, message) {
  if (client.readyState === WebSocket.OPEN) {
    client.send(JSON.stringify(message));
  }
}

// Get list of online users
function getOnlineUsers() {
  const users = [];
  clients.forEach((userData, client) => {
    if (client.readyState === WebSocket.OPEN) {
      users.push(userData.user);
    }
  });
  return users;
}

// Send updated user list to all clients
function broadcastUserList() {
  const userList = {
    type: 'user_list',
    users: getOnlineUsers()
  };
  broadcast(userList);
}

wss.on('connection', (ws) => {
  console.log('New client connected');

  ws.on('message', (data) => {
    try {
      const message = JSON.parse(data.toString());
      console.log('Received message:', message);

      switch (message.type) {
        case 'user_join':
          // Store user info
          clients.set(ws, {
            user: message.user,
            joinTime: new Date()
          });

          console.log(`User ${message.user} joined`);

          // Notify other users about new user
          broadcast({
            type: 'user_joined',
            user: message.user,
            timestamp: message.timestamp
          }, ws);

          // Send updated user list to all clients
          broadcastUserList();
          break;

        case 'message':
          // Broadcast the message to all other clients
          console.log(`Broadcasting message from ${message.message.user}`);
          broadcast({
            type: 'message',
            message: message.message
          }, ws);
          break;

        default:
          console.log('Unknown message type:', message.type);
      }
    } catch (error) {
      console.error('Error parsing message:', error);
    }
  });

  ws.on('close', () => {
    const userData = clients.get(ws);
    if (userData) {
      console.log(`User ${userData.user} disconnected`);
      
      // Notify other users about user leaving
      broadcast({
        type: 'user_left',
        user: userData.user,
        timestamp: new Date().toISOString()
      });

      // Remove user from clients map
      clients.delete(ws);

      // Send updated user list to remaining clients
      broadcastUserList();
    }
  });

  ws.on('error', (error) => {
    console.error('WebSocket error:', error);
  });
});

// Handle server errors
wss.on('error', (error) => {
  console.error('WebSocket server error:', error);
});

// Start the server
const PORT = process.env.PORT || 8080;
server.listen(PORT, () => {
  console.log(`WebSocket server is running on port ${PORT}`);
  console.log(`WebSocket URL: ws://localhost:${PORT}`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('Shutting down WebSocket server...');
  wss.close(() => {
    server.close(() => {
      console.log('Server closed');
      process.exit(0);
    });
  });
});

process.on('SIGINT', () => {
  console.log('Shutting down WebSocket server...');
  wss.close(() => {
    server.close(() => {
      console.log('Server closed');
      process.exit(0);
    });
  });
});