import { Router } from 'express';
import { getUsers, getUserById } from '../controllers/user.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';

const router = Router();

router.use(requireAuth);
router.get('/', getUsers);
router.get('/:id', getUserById);

export default router;
