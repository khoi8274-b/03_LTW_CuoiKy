import express from 'express';
import { getLandlordDashboard } from '../controllers/dashboardController.js';
import { protect, authorizeRoles } from '../middlewares/authMiddleware.js';

const router = express.Router();

router.get('/', protect, authorizeRoles('landlord'), getLandlordDashboard);

export default router;