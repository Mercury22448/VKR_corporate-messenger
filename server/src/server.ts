import express from 'express';
import http from 'http';
import path from 'path';
import cors from 'cors';
import dotenv from 'dotenv';
import { Server as SocketIOServer } from 'socket.io';

import authRoutes from './routes/auth.routes.js';
import userRoutes from './routes/user.routes.js';
import chatRoutes from './routes/chat.routes.js';
import uploadRoutes from './routes/upload.routes.js';
import { socketManager } from './services/socket.service.js';

dotenv.config();

const app = express();
const server = http.createServer(app);

const PORT = process.env.PORT || 4000;
const uploadDir = path.resolve(process.env.UPLOAD_DIR || './uploads');

// Setup CORS
app.use(cors({
  origin: '*', // Allow all local client origins (Electron / Vite)
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Static route for uploaded media
app.use('/uploads', express.static(uploadDir));

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/chats', chatRoutes);
app.use('/api/upload', uploadRoutes);

// Health check
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'Agronout Corporate Messenger API',
    time: new Date().toISOString(),
  });
});

// Setup Socket.IO
const io = new SocketIOServer(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
  maxHttpBufferSize: 50 * 1024 * 1024,
});

socketManager.init(io);

// Start server
server.listen(PORT, () => {
  console.log(`=======================================================`);
  console.log(`🌾 Сервер «Агроноут Мессенджер» успешно запущен!`);
  console.log(`📡 URL API: http://localhost:${PORT}`);
  console.log(`📁 Директория файлов: ${uploadDir}`);
  console.log(`=======================================================`);
});
