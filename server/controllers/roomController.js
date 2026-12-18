import mongoose from 'mongoose';
import BoardingHouse from '../models/BoardingHouse.js';
import Room from '../models/Room.js';
import Contract from '../models/Contract.js';

const VALID_STATUSES = ['Trống', 'Đang thuê', 'Đang sửa'];

// [GET] /api/rooms - Lấy danh sách phòng của chủ trọ (chỉ phòng thuộc dãy trọ của mình)
export const getLandlordRooms = async (req, res, next) => {
  try {
    const ownerId = req.user._id || req.user.id;
    const { houseId, status, search = '' } = req.query;

    const houses = await BoardingHouse.find({ ownerId }).select('_id');
    const houseIds = houses.map((h) => h._id);

    const filter = {};
    if (houseId) {
      if (!mongoose.Types.ObjectId.isValid(houseId)) {
        return res.status(400).json({ message: 'ID dãy trọ không hợp lệ' });
      }
      const isOwned = houseIds.some((hid) => hid.toString() === String(houseId));
      if (!isOwned) {
        return res.status(403).json({ message: 'Bạn không có quyền xem phòng của dãy trọ khác' });
      }
      filter.houseId = houseId;
    } else {
      filter.houseId = { $in: houseIds };
    }

    if (status && VALID_STATUSES.includes(status)) {
      filter.status = status;
    }

    if (search.trim()) {
      const keyword = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = { $regex: keyword, $options: 'i' };
      filter.$or = [{ roomNumber: regex }, { name: regex }, { description: regex }];
    }

    const rooms = await Room.find(filter)
      .populate('houseId', 'name address electricPrice waterPrice serviceFee')
      .sort({ houseId: 1, floor: 1, roomNumber: 1, createdAt: -1 });

    return res.status(200).json({ data: rooms, total: rooms.length });
  } catch (error) {
    next(error);
  }
};

// [POST] /api/rooms - Thêm phòng trọ mới
export const createRoom = async (req, res, next) => {
  try {
    const ownerId = req.user._id || req.user.id;
    const {
      houseId,
      roomNumber,
      name,
      floor,
      area,
      maxOccupants,
      price,
      status,
      amenities,
      images,
      description,
    } = req.body;

    const finalRoomNumber = (roomNumber || name || '').trim();
    if (!houseId || !mongoose.Types.ObjectId.isValid(houseId)) {
      return res.status(400).json({ message: 'Vui lòng chọn dãy trọ hợp lệ cho phòng' });
    }
    if (!finalRoomNumber) {
      return res.status(400).json({ message: 'Số phòng / tên phòng không được để trống' });
    }
    if (price === undefined || !Number.isFinite(Number(price)) || Number(price) < 0) {
      return res.status(400).json({ message: 'Giá thuê phòng phải lớn hơn hoặc bằng 0' });
    }

    const house = await BoardingHouse.findOne({ _id: houseId, ownerId });
    if (!house) {
      return res.status(403).json({ message: 'Bạn không có quyền thêm phòng vào dãy trọ này' });
    }

    const duplicate = await Room.findOne({
      houseId,
      $or: [{ roomNumber: finalRoomNumber }, { name: finalRoomNumber }],
    });
    if (duplicate) {
      return res.status(400).json({ message: `Phòng "${finalRoomNumber}" đã tồn tại trong dãy này` });
    }

    const newRoom = await Room.create({
      houseId,
      roomNumber: finalRoomNumber,
      name: finalRoomNumber,
      floor: Number(floor) >= 1 ? Number(floor) : 1,
      area: Number(area) > 0 ? Number(area) : 20,
      maxOccupants: Number(maxOccupants) >= 1 ? Number(maxOccupants) : 2,
      price: Number(price),
      status: VALID_STATUSES.includes(status) ? status : 'Trống',
      amenities: Array.isArray(amenities) ? amenities : [],
      images: Array.isArray(images) ? images.filter(Boolean) : [],
      description: description?.trim() || '',
    });

    const populated = await Room.findById(newRoom._id).populate(
      'houseId',
      'name address electricPrice waterPrice serviceFee'
    );

    return res.status(201).json({ message: 'Thêm phòng thành công', data: populated });
  } catch (error) {
    next(error);
  }
};

// [PUT] /api/rooms/:id - Cập nhật thông tin phòng
export const updateRoom = async (req, res, next) => {
  try {
    const ownerId = req.user._id || req.user.id;
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'ID phòng không hợp lệ' });
    }

    const room = await Room.findById(id).populate('houseId');
    if (!room) {
      return res.status(404).json({ message: 'Không tìm thấy phòng' });
    }

    if (!room.houseId || room.houseId.ownerId?.toString() !== ownerId.toString()) {
      return res.status(403).json({ message: 'Bạn không có quyền chỉnh sửa phòng này' });
    }

    const {
      houseId,
      roomNumber,
      name,
      floor,
      area,
      maxOccupants,
      price,
      status,
      amenities,
      images,
      description,
    } = req.body;

    let targetHouseId = room.houseId._id || room.houseId;
    if (houseId && mongoose.Types.ObjectId.isValid(houseId)) {
      const targetHouse = await BoardingHouse.findOne({ _id: houseId, ownerId });
      if (!targetHouse) {
        return res.status(403).json({ message: 'Dãy trọ được chọn không thuộc quyền quản lý của bạn' });
      }
      targetHouseId = houseId;
      room.houseId = houseId;
    }

    const nextNumber = (roomNumber ?? name)?.trim();
    if (nextNumber) {
      const duplicate = await Room.findOne({
        _id: { $ne: id },
        houseId: targetHouseId,
        $or: [{ roomNumber: nextNumber }, { name: nextNumber }],
      });
      if (duplicate) {
        return res.status(400).json({ message: `Phòng "${nextNumber}" đã tồn tại trong dãy này` });
      }
      room.roomNumber = nextNumber;
      room.name = nextNumber;
    }
    if (floor !== undefined) room.floor = Math.max(1, Number(floor) || 1);
    if (area !== undefined) room.area = Math.max(1, Number(area) || 1);
    if (maxOccupants !== undefined) room.maxOccupants = Math.max(1, Number(maxOccupants) || 1);
    if (price !== undefined && Number.isFinite(Number(price))) room.price = Math.max(0, Number(price));
    if (status && VALID_STATUSES.includes(status)) room.status = status;
    if (Array.isArray(amenities)) room.amenities = amenities;
    if (Array.isArray(images)) room.images = images.filter(Boolean);
    if (description !== undefined) room.description = description.trim();

    await room.save();

    const updated = await Room.findById(id).populate(
      'houseId',
      'name address electricPrice waterPrice serviceFee'
    );

    return res.status(200).json({ message: 'Cập nhật phòng thành công', data: updated });
  } catch (error) {
    next(error);
  }
};

// [PATCH] /api/rooms/:id/status - Đổi nhanh trạng thái phòng
export const updateRoomStatus = async (req, res, next) => {
  try {
    const ownerId = req.user._id || req.user.id;
    const { id } = req.params;
    const { status } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'ID phòng không hợp lệ' });
    }
    if (!VALID_STATUSES.includes(status)) {
      return res.status(400).json({ message: `Trạng thái phải thuộc: ${VALID_STATUSES.join(', ')}` });
    }

    const room = await Room.findById(id).populate('houseId');
    if (!room) {
      return res.status(404).json({ message: 'Không tìm thấy phòng' });
    }
    if (!room.houseId || room.houseId.ownerId?.toString() !== ownerId.toString()) {
      return res.status(403).json({ message: 'Bạn không có quyền cập nhật phòng này' });
    }

    room.status = status;
    await room.save();

    return res.status(200).json({ message: 'Đã cập nhật trạng thái phòng', data: room });
  } catch (error) {
    next(error);
  }
};

// [DELETE] /api/rooms/:id - Xóa phòng (chặn nếu đang thuê hoặc có hợp đồng hiệu lực)
export const deleteRoom = async (req, res, next) => {
  try {
    const ownerId = req.user._id || req.user.id;
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'ID phòng không hợp lệ' });
    }

    const room = await Room.findById(id).populate('houseId');
    if (!room) {
      return res.status(404).json({ message: 'Không tìm thấy phòng' });
    }
    if (!room.houseId || room.houseId.ownerId?.toString() !== ownerId.toString()) {
      return res.status(403).json({ message: 'Bạn không có quyền xóa phòng này' });
    }
    if (room.status === 'Đang thuê') {
      return res.status(400).json({ message: 'Không thể xóa phòng đang có người thuê' });
    }

    const activeContract = await Contract.exists({ room: id, status: 'Hiệu lực' });
    if (activeContract) {
      return res.status(400).json({
        message: 'Không thể xóa phòng vì đang có hợp đồng thuê còn hiệu lực',
      });
    }

    await room.deleteOne();
    return res.status(200).json({ message: 'Đã xóa phòng thành công' });
  } catch (error) {
    next(error);
  }
};
