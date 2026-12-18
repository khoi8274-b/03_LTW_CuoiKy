import mongoose from 'mongoose';

const maintenanceRequestSchema = new mongoose.Schema(
  {
    roomId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Room',
      required: [true, 'Thiếu thông tin phòng'],
    },
    tenantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Thiếu thông tin người thuê'],
    },
    title: {
      type: String,
      required: [true, 'Vui lòng nhập tiêu đề sự cố'],
      trim: true,
      minlength: [5, 'Tiêu đề phải có ít nhất 5 ký tự'],
      maxlength: [150, 'Tiêu đề không quá 150 ký tự'],
    },
    description: {
      type: String,
      required: [true, 'Vui lòng mô tả chi tiết sự cố'],
      trim: true,
      minlength: [10, 'Mô tả phải có ít nhất 10 ký tự'],
      maxlength: [1000, 'Mô tả không quá 1000 ký tự'],
    },
    imageUrl: {
      type: String,
      default: '',
    },
    status: {
      type: String,
      enum: {
        values: ['Mới', 'Đang xử lý', 'Xong'],
        message: 'Trạng thái không hợp lệ',
      },
      default: 'Mới',
    },
  },
  {
    timestamps: true,
    collection: 'maintenance_requests',
  }
);

const MaintenanceRequest =
  mongoose.models.MaintenanceRequest ||
  mongoose.model('MaintenanceRequest', maintenanceRequestSchema);

export default MaintenanceRequest;
