import mongoose from 'mongoose'

const contractSchema = new mongoose.Schema(
  {
    room:     { type: mongoose.Schema.Types.ObjectId, ref: 'Room', required: true },
    tenant:   { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    landlord: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    startDate: { type: Date, required: true },
    endDate:   { type: Date, required: true },
    rent:      { type: Number, required: true, min: 0 },   // tiền thuê/tháng
    deposit:   { type: Number, default: 0, min: 0 },       // tiền cọc
    status: {
      type: String,
      enum: ['Hiệu lực', 'Đã kết thúc'],
      default: 'Hiệu lực',
    },
    endedAt: Date,
  },
  { timestamps: true }
);

// Mỗi phòng chỉ được có TỐI ĐA 1 hợp đồng đang "Hiệu lực".
// Đây là "chốt chặn cuối" ở tầng database.
contractSchema.index(
  { room: 1 },
  { unique: true, partialFilterExpression: { status: 'Hiệu lực' } }
);

export default mongoose.model('Contract', contractSchema);