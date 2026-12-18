import mongoose from 'mongoose';
import MaintenanceRequest from '../models/MaintenanceRequest.js';
import Contract from '../models/Contract.js';
import Room from '../models/Room.js';

const VALID_STATUSES = ['Mới', 'Đang xử lý', 'Xong'];

const getHouseModel = () => mongoose.models.BoardingHouse || mongoose.models.House || null;

const getRoomPopulate = () =>
  getHouseModel()
    ? {
        path: 'roomId',
        select: 'roomNumber name houseId',
        populate: { path: 'houseId', select: 'name address ownerId' },
      }
    : { path: 'roomId', select: 'roomNumber name' };

// Tương thích cả trạng thái tiếng Việt của TV4 ('Hiệu lực') lẫn các kiểu cũ
const ACTIVE_CONTRACT_FILTER = {
  $or: [
    { status: 'Hiệu lực' },
    { status: 'active' },
    { isActive: true },
  ],
};

// Chuẩn hóa roomNumber và fullName để UI của TV6 luôn hiển thị đầy đủ
const normalizeRequest = (doc) => {
  const obj = doc.toObject ? doc.toObject() : { ...doc };
  if (obj.roomId && typeof obj.roomId === 'object') {
    obj.roomId.roomNumber = obj.roomId.roomNumber || obj.roomId.name || 'Phòng';
  }
  if (obj.tenantId && typeof obj.tenantId === 'object') {
    obj.tenantId.fullName = obj.tenantId.fullName || obj.tenantId.name || 'Khách thuê';
  }
  return obj;
};

// [POST] /api/maintenances - Người thuê gửi yêu cầu sửa chữa kèm ảnh
export const createMaintenanceRequest = async (req, res, next) => {
  try {
    const userId = req.user._id || req.user.id;
    const { title, description, roomId } = req.body;

    if (!title?.trim() || !description?.trim()) {
      return res.status(400).json({ message: 'Tiêu đề và mô tả không được để trống' });
    }

    const andConditions = [
      { $or: [{ tenant: userId }, { tenantId: userId }] },
      ACTIVE_CONTRACT_FILTER,
    ];

    if (roomId) {
      if (!mongoose.Types.ObjectId.isValid(roomId)) {
        return res.status(400).json({ message: 'Mã phòng không hợp lệ' });
      }
      andConditions.push({ $or: [{ room: roomId }, { roomId }] });
    }

    const activeContract = await Contract.findOne({ $and: andConditions }).sort({ createdAt: -1 });
    if (!activeContract) {
      return res.status(403).json({
        message: 'Bạn không có hợp đồng thuê hiệu lực tại phòng này để gửi yêu cầu sửa chữa',
      });
    }

    const targetRoomId = activeContract.room || activeContract.roomId;
    const imageUrl = req.file ? `/uploads/maintenances/${req.file.filename}` : '';

    const newRequest = await MaintenanceRequest.create({
      roomId: targetRoomId,
      tenantId: userId,
      title: title.trim(),
      description: description.trim(),
      imageUrl,
      status: 'Mới',
    });

    const populatedRequest = await MaintenanceRequest.findById(newRequest._id)
      .populate(getRoomPopulate())
      .populate('tenantId', 'name fullName phone email');

    return res.status(201).json({
      message: 'Gửi yêu cầu sửa chữa thành công',
      data: normalizeRequest(populatedRequest),
    });
  } catch (error) {
    next(error);
  }
};

// [GET] /api/maintenances/my-requests - Người thuê xem danh sách yêu cầu của mình
export const getMyMaintenanceRequests = async (req, res, next) => {
  try {
    const userId = req.user._id || req.user.id;
    const { status } = req.query;

    const filter = { tenantId: userId };
    if (status && VALID_STATUSES.includes(status)) {
      filter.status = status;
    }

    const requests = await MaintenanceRequest.find(filter)
      .populate(getRoomPopulate())
      .sort({ createdAt: -1 });

    const normalized = requests.map(normalizeRequest);
    return res.status(200).json({
      data: normalized,
      total: normalized.length,
    });
  } catch (error) {
    next(error);
  }
};

// [GET] /api/maintenances - Chủ trọ xem tất cả yêu cầu thuộc các dãy trọ của mình
export const getLandlordMaintenanceRequests = async (req, res, next) => {
  try {
    const ownerId = req.user._id || req.user.id;
    const { status, search = '', page = 1, limit = 10 } = req.query;

    const HouseModel = getHouseModel();
    let roomIds = [];

    if (HouseModel) {
      const houses = await HouseModel.find({ ownerId }).select('_id');
      const houseIds = houses.map((h) => h._id);
      const rooms = await Room.find({ houseId: { $in: houseIds } }).select('_id');
      roomIds = rooms.map((r) => r._id);
    }

    const filter = { roomId: { $in: roomIds } };
    if (status && VALID_STATUSES.includes(status)) {
      filter.status = status;
    }
    if (search.trim()) {
      const keyword = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = [
        { title: { $regex: keyword, $options: 'i' } },
        { description: { $regex: keyword, $options: 'i' } },
      ];
    }

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.max(1, Math.min(50, Number(limit) || 10));
    const skip = (pageNum - 1) * limitNum;

    const [requests, total] = await Promise.all([
      MaintenanceRequest.find(filter)
        .populate(getRoomPopulate())
        .populate('tenantId', 'name fullName phone email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum),
      MaintenanceRequest.countDocuments(filter),
    ]);

    return res.status(200).json({
      data: requests.map(normalizeRequest),
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  } catch (error) {
    next(error);
  }
};

// [PATCH] /api/maintenances/:id/status - Chủ trọ cập nhật trạng thái (Mới -> Đang xử lý -> Xong)
export const updateMaintenanceStatus = async (req, res, next) => {
  try {
    const ownerId = req.user._id || req.user.id;
    const { id } = req.params;
    const { status } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'ID yêu cầu không hợp lệ' });
    }
    if (!VALID_STATUSES.includes(status)) {
      return res.status(400).json({
        message: `Trạng thái phải thuộc: ${VALID_STATUSES.join(', ')}`,
      });
    }

    const request = await MaintenanceRequest.findById(id).populate(getRoomPopulate());
    if (!request) {
      return res.status(404).json({ message: 'Không tìm thấy yêu cầu sửa chữa' });
    }

    const houseOwnerId = request.roomId?.houseId?.ownerId?.toString();
    if (!houseOwnerId || houseOwnerId !== ownerId.toString()) {
      return res.status(403).json({
        message: 'Bạn không có quyền cập nhật yêu cầu của dãy trọ khác',
      });
    }

    request.status = status;
    await request.save();

    const updated = await MaintenanceRequest.findById(id)
      .populate(getRoomPopulate())
      .populate('tenantId', 'name fullName phone email');

    return res.status(200).json({
      message: 'Cập nhật trạng thái thành công',
      data: normalizeRequest(updated),
    });
  } catch (error) {
    next(error);
  }
};
