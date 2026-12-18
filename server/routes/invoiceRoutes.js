import express from 'express';
import {
  getRoomsForBilling,
  createBulkInvoices,
  getInvoices,
  getInvoiceById,
  markAsPaid,
} from '../controllers/invoiceController.js';
import { protect } from '../middlewares/authMiddleware.js';

const router = express.Router();

router.get('/prepare', protect, getRoomsForBilling);
router.post('/bulk', protect, createBulkInvoices);
router.get('/', protect, getInvoices);
router.get('/:id', protect, getInvoiceById);
router.patch('/:id/pay', protect, markAsPaid);

export default router;