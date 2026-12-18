import express from 'express';
import {
  getLandlordRooms,
  createRoom,
  updateRoom,
  updateRoomStatus,
  deleteRoom,
} from '../controllers/roomController.js';
import { protect, authorizeRoles } from '../middlewares/authMiddleware.js';

const router = express.Router();

router.use(protect, authorizeRoles('landlord'));

router.route('/').get(getLandlordRooms).post(createRoom);
router.route('/:id').put(updateRoom).delete(deleteRoom);
router.patch('/:id/status', updateRoomStatus);

export default router;