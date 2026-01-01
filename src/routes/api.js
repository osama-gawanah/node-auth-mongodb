import express from 'express';
import healthController from '../controllers/healthController.js';
import userRoutes from './apps/auth/user.routes.js';

const router = express.Router();

// Health check route
router.get('/health', healthController.check);

// User routes
router.use('/users', userRoutes);

export default router;

