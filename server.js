const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const mysql = require('mysql2');
const cors = require('cors');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.static('public')); // Serves front-end static files from the public folder

const server = http.createServer(app);
const io = new Server(server, {
    cors: { origin: "*" }
});

// SQL Database Connection Pooling (Better for online production/Render)
const db = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_DATABASE || 'pro_chat_db',
    port: process.env.DB_PORT || 3306,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

// Check database connection status
db.getConnection((err, connection) => {
    if (err) {
        console.error('⚠️ Database connection failed: ' + err.message);
    } else {
        console.log('✅ Connected securely to SQL Database.');
        connection.release();
    }
});

// Real-time Web Socket Logic
io.on('connection', (socket) => {
    console.log('🔌 A user connected:', socket.id);

    // 1. Fetch past chat history from SQL when a user joins
    db.query('SELECT * FROM messages ORDER BY sent_at ASC LIMIT 50', (err, results) => {
        if (!err) {
            socket.emit('load_history', results);
        } else {
            console.error('Error fetching history:', err);
        }
    });

    // 2. Handle a new broadcast message sent from client
    socket.on('send_message', (data) => {
        const { username, message } = data;
        
        // Write message live into SQL database
        db.query('INSERT INTO messages (username, message) VALUES (?, ?)', [username, message], (err, result) => {
            if (!err) {
                // Instantly sync & broadcast back to everyone online
                io.emit('receive_message', { 
                    username, 
                    message, 
                    sent_at: new Date() 
                });
            } else {
                console.error('Error saving message:', err);
            }
        });
    });

    socket.on('disconnect', () => {
        console.log('❌ User disconnected:', socket.id);
    });
});

// تـعـديـل: تـغـيـيـر الـبـورت إلـى 5000 لـتـفـادي الـتـعـارض مـع FiveM
const PORT = process.env.PORT || 5000;
server.listen(PORT, '0.0.0.0', () => console.log(`🚀 Chat server running live on port ${PORT}`));