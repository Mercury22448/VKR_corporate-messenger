"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const http_1 = __importDefault(require("http"));
const path_1 = __importDefault(require("path"));
const cors_1 = __importDefault(require("cors"));
const dotenv_1 = __importDefault(require("dotenv"));
const socket_io_1 = require("socket.io");
const auth_routes_js_1 = __importDefault(require("./routes/auth.routes.js"));
const user_routes_js_1 = __importDefault(require("./routes/user.routes.js"));
const chat_routes_js_1 = __importDefault(require("./routes/chat.routes.js"));
const upload_routes_js_1 = __importDefault(require("./routes/upload.routes.js"));
const socket_service_js_1 = require("./services/socket.service.js");
dotenv_1.default.config();
const app = (0, express_1.default)();
const server = http_1.default.createServer(app);
const PORT = process.env.PORT || 4000;
const uploadDir = path_1.default.resolve(process.env.UPLOAD_DIR || './uploads');
// Setup CORS
app.use((0, cors_1.default)({
    origin: '*', // Allow all local client origins (Electron / Vite)
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
}));
app.use(express_1.default.json({ limit: '50mb' }));
app.use(express_1.default.urlencoded({ extended: true, limit: '50mb' }));
// Static route for uploaded media
app.use('/uploads', express_1.default.static(uploadDir));
// API routes
app.use('/api/auth', auth_routes_js_1.default);
app.use('/api/users', user_routes_js_1.default);
app.use('/api/chats', chat_routes_js_1.default);
app.use('/api/upload', upload_routes_js_1.default);
// Health check
app.get('/api/health', (_req, res) => {
    res.json({
        status: 'ok',
        service: 'Agronout Corporate Messenger API',
        time: new Date().toISOString(),
    });
});
// Setup Socket.IO
const io = new socket_io_1.Server(server, {
    cors: {
        origin: '*',
        methods: ['GET', 'POST'],
    },
    maxHttpBufferSize: 50 * 1024 * 1024,
});
socket_service_js_1.socketManager.init(io);
// Start server
server.listen(PORT, () => {
    console.log(`=======================================================`);
    console.log(`🌾 Сервер «Агроноут Мессенджер» успешно запущен!`);
    console.log(`📡 URL API: http://localhost:${PORT}`);
    console.log(`📁 Директория файлов: ${uploadDir}`);
    console.log(`=======================================================`);
});
