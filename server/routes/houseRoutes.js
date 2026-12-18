import express from 'express';
import {
  getLandlordHouses,
  createHouse,
  updateHouse,
  deleteHouse,
} from '../controllers/houseController.js';
import { protect, authorizeRoles } from '../middlewares/authMiddleware.js';

const router = express.Router();

router.use(protect, authorizeRoles('landlord'));

router.route('/').get(getLandlordHouses).post(createHouse);
router.route('/:id').put(updateHouse).delete(deleteHouse);

export default router;