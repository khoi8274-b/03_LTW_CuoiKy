import express from 'express';
import {
  createMaintenanceRequest,
  getMyMaintenanceRequests,
  getLandlordMaintenanceRequests,
  updateMaintenanceStatus,
} from '../controllers/maintenanceController.js';
import { protect, authorizeRoles } from '../middlewares/authMiddleware.js';
import { uploadMaintenanceImage } from '../middlewares/uploadMiddleware.js';

const router = express.Router();

// Luồng Người thuê
router.post(
  '/',
  protect,
  authorizeRoles('tenant'),
  uploadMaintenanceImage,
  createMaintenanceRequest
);
router.get('/my-requests', protect, authorizeRoles('tenant'), getMyMaintenanceRequests);

// Luồng Chủ trọ
router.get('/', protect, authorizeRoles('landlord'), getLandlordMaintenanceRequests);
router.patch('/:id/status', protect, authorizeRoles('landlord'), updateMaintenanceStatus);

export default router;