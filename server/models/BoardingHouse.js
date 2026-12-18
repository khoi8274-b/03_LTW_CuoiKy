import mongoose from 'mongoose';

const boardingHouseSchema = new mongoose.Schema(
  {
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    name: {
      type: String,
      required: [true, 'Tên dãy trọ không được để trống'],
      trim: true,
    },
    address: {
      type: String,
      required: [true, 'Địa chỉ dãy trọ không được để trống'],
      trim: true,
    },
    electricPrice: {
      type: Number,
      default: 3500,
      min: 0,
    },
    waterPrice: {
      type: Number,
      default: 20000,
      min: 0,
    },
    serviceFee: {
      type: Number,
      default: 100000,
      min: 0,
    },
    description: {
      type: String,
      default: '',
      trim: true,
    },
  },
  { timestamps: true }
);

const BoardingHouse =
  mongoose.models.BoardingHouse || mongoose.model('BoardingHouse', boardingHouseSchema);

export default BoardingHouse;