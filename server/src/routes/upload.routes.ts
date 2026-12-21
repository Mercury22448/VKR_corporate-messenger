import { Router } from 'express';
import {
  uploadFiles,
  uploadAvatar,
  uploadMiddleware,
} from '../controllers/upload.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';

const router = Router();

router.use(requireAuth);

router.post('/', uploadMiddleware.array('files', 10), uploadFiles);
router.post('/avatar', uploadMiddleware.single('avatar'), uploadAvatar);

export default router;
