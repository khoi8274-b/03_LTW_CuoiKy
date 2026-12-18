import express from 'express';
import { protect } from '../middlewares/authMiddleware.js';
import * as c from '../controllers/contractController.js';

const router = express.Router();

const authorize = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return res.status(403).json({ message: 'Bạn không có quyền thực hiện thao tác này.' });
  }
  next();
};

// Route cố định (/my, /options) đặt TRƯỚC route có tham số (/:id)
router.get('/my', protect, authorize('tenant'), c.getMyContracts);
router.get('/options', protect, authorize('landlord'), c.getOptions);
router.get('/', protect, authorize('landlord'), c.getLandlordContracts);
router.post('/', protect, authorize('landlord'), c.createContract);
router.patch('/:id/end', protect, authorize('landlord'), c.endContract);

export default router;