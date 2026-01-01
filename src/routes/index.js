import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import homeController from '../controllers/homeController.js';
import apiRoutes from './api.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const router = express.Router();

// Home route
router.get('/', homeController.index);

// 2FA Setup page
router.get('/2fa-setup', (req, res) => {
  res.sendFile(path.join(__dirname, '../../public/2fa-setup.html'));
});

// API routes
router.use('/api', apiRoutes);

export default router;

