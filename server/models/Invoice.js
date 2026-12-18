import mongoose from 'mongoose';

const electricTierSchema = new mongoose.Schema(
  {
    tier: Number,
    label: String,
    kwh: Number,
    unitPrice: Number,
    amount: Number,
  },
  { _id: false }
);

const serviceItemSchema = new mongoose.Schema(
  {
    key: String,
    label: String,
    per: { type: String, enum: ['room', 'person'] },
    unitLabel: String,
    quantity: Number,
    unitPrice: Number,
    amount: Number,
  },
  { _id: false }
);

const invoiceSchema = new mongoose.Schema(
  {
    roomId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Room',
      required: true,
    },
    contractId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Contract',
      required: true,
    },
    month: { type: Number, required: true, min: 1, max: 12 },
    year: { type: Number, required: true },
    oldElectric: { type: Number, required: true, min: 0 },
    newElectric: { type: Number, required: true, min: 0 },
    oldWater: { type: Number, required: true, min: 0 },
    newWater: { type: Number, required: true, min: 0 },

    // Chi tiết tiền thuê, số người ở thực tế & snapshot tính toán tại thời điểm xuất phiếu
    rentAmount: { type: Number, default: 0, min: 0 },
    occupants: { type: Number, default: 1, min: 0 },

    // Điện bậc thang
    electricPricingMode: { type: String, enum: ['tiered', 'flat'], default: 'flat' },
    electricUsage: { type: Number, default: 0, min: 0 },
    electricSubTotal: { type: Number, default: 0, min: 0 },
    electricVatRate: { type: Number, default: 0, min: 0 },
    electricVatAmount: { type: Number, default: 0, min: 0 },
    electricAmount: { type: Number, default: 0, min: 0 },
    electricBreakdown: { type: [electricTierSchema], default: [] },

    // Nước
    waterUsage: { type: Number, default: 0, min: 0 },
    waterPrice: { type: Number, default: 0, min: 0 },
    waterAmount: { type: Number, default: 0, min: 0 },

    // Dịch vụ tách riêng theo các mục phòng có tích (không gộp serviceFee cũ)
    serviceItems: { type: [serviceItemSchema], default: [] },
    serviceFee: { type: Number, default: 0, min: 0 },

    totalAmount: { type: Number, required: true, min: 0 },
    isPaid: { type: Boolean, default: false },
  },
  { timestamps: true }
);

// Chặn tạo trùng 2 hóa đơn cho cùng 1 phòng trong cùng tháng/năm
invoiceSchema.index({ roomId: 1, month: 1, year: 1 }, { unique: true });

const Invoice = mongoose.model('Invoice', invoiceSchema);
export default Invoice;