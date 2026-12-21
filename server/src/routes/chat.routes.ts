import { Router } from 'express';
import {
  getChats,
  createChat,
  getChatById,
  getChatMessages,
  sendMessage,
  editMessage,
  togglePinMessage,
  markChatRead,
  forwardMessages,
  searchMessages,
} from '../controllers/chat.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';

const router = Router();

router.use(requireAuth);

router.get('/', getChats);
router.post('/', createChat);
router.post('/forward', forwardMessages);
router.get('/search', searchMessages);

router.get('/:id', getChatById);
router.get('/:id/messages', getChatMessages);
router.post('/:id/messages', sendMessage);
router.put('/:id/messages/:messageId', editMessage);
router.post('/:id/pin/:messageId', togglePinMessage);
router.post('/:id/read', markChatRead);

export default router;
