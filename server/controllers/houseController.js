import mongoose from 'mongoose';
import BoardingHouse from '../models/BoardingHouse.js';
import Room from '../models/Room.js';
import Contract from '../models/Contract.js';

const toNonNeg = (val, fallback) => {
  const num = Number(val);
  return Number.isFinite(num) && num >= 0 ? num : fallback;
};

// [GET] /api/houses - Lấy danh sách dãy trọ của chủ trọ kèm thống kê số phòng
export const getLandlordHouses = async (req, res, next) => {
  try {
    const ownerId = req.user._id || req.user.id;
    const houses = await BoardingHouse.find({ ownerId }).sort({ createdAt: -1 }).lean();

    const houseIds = houses.map((h) => h._id);
    const roomCounts = await Room.aggregate([
      { $match: { houseId: { $in: houseIds } } },
      {
        $group: {
          _id: { houseId: '$houseId', status: '$status' },
          count: { $sum: 1 },
        },
      },
    ]);

    const housesWithStats = houses.map((house) => {
      let totalRooms = 0;
      let availableRooms = 0;
      let rentedRooms = 0;
      let maintenanceRooms = 0;

      roomCounts.forEach((item) => {
        if (item._id.houseId?.toString() === house._id.toString()) {
          totalRooms += item.count;
          if (item._id.status === 'Trống') availableRooms += item.count;
          if (item._id.status === 'Đang thuê') rentedRooms += item.count;
          if (item._id.status === 'Đang sửa') maintenanceRooms += item.count;
        }
      });

      return {
        ...house,
        stats: { totalRooms, availableRooms, rentedRooms, maintenanceRooms },
      };
    });

    return res.status(200).json({ data: housesWithStats });
  } catch (error) {
    next(error);
  }
};

// [POST] /api/houses - Tạo dãy trọ mới
export const createHouse = async (req, res, next) => {
  try {
    const ownerId = req.user._id || req.user.id;
    const { name, address, electricPrice, waterPrice, serviceFee, description } = req.body;

    if (!name?.trim() || !address?.trim()) {
      return res.status(400).json({ message: 'Vui lòng nhập đầy đủ tên dãy trọ và địa chỉ' });
    }

    const house = await BoardingHouse.create({
      ownerId,
      name: name.trim(),
      address: address.trim(),
      electricPrice: toNonNeg(electricPrice, 3500),
      waterPrice: toNonNeg(waterPrice, 20000),
      serviceFee: toNonNeg(serviceFee, 100000),
      description: description?.trim() || '',
    });

    return res.status(201).json({
      message: 'Thêm dãy trọ thành công',
      data: {
        ...house.toObject(),
        stats: { totalRooms: 0, availableRooms: 0, rentedRooms: 0, maintenanceRooms: 0 },
      },
    });
  } catch (error) {
    next(error);
  }
};

// [PUT] /api/houses/:id - Cập nhật dãy trọ & đơn giá điện/nước
export const updateHouse = async (req, res, next) => {
  try {
    const ownerId = req.user._id || req.user.id;
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'ID dãy trọ không hợp lệ' });
    }

    const house = await BoardingHouse.findOne({ _id: id, ownerId });
    if (!house) {
      return res.status(404).json({ message: 'Không tìm thấy dãy trọ hoặc bạn không có quyền sửa' });
    }

    const { name, address, electricPrice, waterPrice, serviceFee, description } = req.body;
    if (name !== undefined) {
      if (!name.trim()) return res.status(400).json({ message: 'Tên dãy trọ không được để trống' });
      house.name = name.trim();
    }
    if (address !== undefined) {
      if (!address.trim()) return res.status(400).json({ message: 'Địa chỉ dãy trọ không được để trống' });
      house.address = address.trim();
    }
    if (electricPrice !== undefined) house.electricPrice = toNonNeg(electricPrice, house.electricPrice);
    if (waterPrice !== undefined) house.waterPrice = toNonNeg(waterPrice, house.waterPrice);
    if (serviceFee !== undefined) house.serviceFee = toNonNeg(serviceFee, house.serviceFee);
    if (description !== undefined) house.description = description.trim();

    await house.save();
    return res.status(200).json({ message: 'Cập nhật dãy trọ thành công', data: house });
  } catch (error) {
    next(error);
  }
};

// [DELETE] /api/houses/:id - Xóa dãy trọ (chặn nếu còn phòng đang thuê hoặc hợp đồng hiệu lực)
export const deleteHouse = async (req, res, next) => {
  try {
    const ownerId = req.user._id || req.user.id;
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'ID dãy trọ không hợp lệ' });
    }

    const house = await BoardingHouse.findOne({ _id: id, ownerId });
    if (!house) {
      return res.status(404).json({ message: 'Không tìm thấy dãy trọ' });
    }

    const houseRooms = await Room.find({ houseId: id }).select('_id status');
    const rentedCount = houseRooms.filter((r) => r.status === 'Đang thuê').length;
    if (rentedCount > 0) {
      return res.status(400).json({
        message: `Không thể xóa dãy trọ vì đang có ${rentedCount} phòng đang được thuê`,
      });
    }

    const roomIds = houseRooms.map((r) => r._id);
    if (roomIds.length > 0) {
      const activeContractsCount = await Contract.countDocuments({
        room: { $in: roomIds },
        status: 'Hiệu lực',
      });
      if (activeContractsCount > 0) {
        return res.status(400).json({
          message: `Không thể xóa dãy trọ vì đang có ${activeContractsCount} hợp đồng còn hiệu lực`,
        });
      }
    }

    await Room.deleteMany({ houseId: id });
    await house.deleteOne();

    return res.status(200).json({ message: 'Đã xóa dãy trọ và các phòng trống liên quan' });
  } catch (error) {
    next(error);
  }
};
