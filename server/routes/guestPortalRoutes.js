import express from 'express';
import mongoose from 'mongoose';
import Room from '../models/Room.js';
import BoardingHouse from '../models/BoardingHouse.js';
import Contact from '../models/Contact.js';
import { protect, authorizeRoles } from '../middlewares/authMiddleware.js';

const router = express.Router();
const VALID_CONTACT_STATUSES = ['pending', 'contacted'];

const parseOptionalNumber = (value) => {
  if (value === undefined || value === null || value === '') return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
};

// 1. Lấy danh sách phòng trống + lọc ($regex, $gte, $lte) + phân trang server-side
router.get('/public/rooms', async (req, res, next) => {
  try {
    const { search, minPrice, maxPrice, minArea, maxArea } = req.query;
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.max(1, Math.min(50, Number(req.query.limit) || 6));
    const skip = (page - 1) * limit;

    // Nhận cả trạng thái tiếng Việt ('Trống' từ TV3) và 'available' cũ
    const filter = { status: { $in: ['Trống', 'available'] } };

    if (search && search.trim()) {
      const keyword = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = [
        { name: { $regex: keyword, $options: 'i' } },
        { roomNumber: { $regex: keyword, $options: 'i' } },
        { description: { $regex: keyword, $options: 'i' } },
      ];
    }

    const minP = parseOptionalNumber(minPrice);
    const maxP = parseOptionalNumber(maxPrice);
    if (minP !== null || maxP !== null) {
      filter.price = {};
      if (minP !== null) filter.price.$gte = minP;
      if (maxP !== null) filter.price.$lte = maxP;
    }

    const minA = parseOptionalNumber(minArea);
    const maxA = parseOptionalNumber(maxArea);
    if (minA !== null || maxA !== null) {
      filter.area = {};
      if (minA !== null) filter.area.$gte = minA;
      if (maxA !== null) filter.area.$lte = maxA;
    }

    const [rooms, total] = await Promise.all([
      Room.find(filter)
        .populate('houseId', 'name address')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Room.countDocuments(filter),
    ]);

    res.json({
      data: rooms,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      },
    });
  } catch (err) {
    next(err);
  }
});

// 2. Khách gửi form liên hệ hỏi thuê phòng
router.post('/public/contacts', async (req, res, next) => {
  try {
    const { fullName, phone, message, roomId } = req.body;

    if (!fullName?.trim() || !phone?.trim() || !message?.trim() || !roomId) {
      return res.status(400).json({ message: 'Vui lòng điền đầy đủ thông tin.' });
    }
    if (!mongoose.Types.ObjectId.isValid(roomId)) {
      return res.status(400).json({ message: 'Mã phòng không hợp lệ.' });
    }

    const roomExists = await Room.exists({ _id: roomId });
    if (!roomExists) {
      return res.status(404).json({ message: 'Không tìm thấy phòng.' });
    }

    const contact = await Contact.create({
      fullName: fullName.trim(),
      phone: phone.trim(),
      message: message.trim(),
      roomId,
    });
    res.status(201).json({ message: 'Gửi liên hệ thành công!', data: contact });
  } catch (err) {
    next(err);
  }
});

// 3. Chủ trọ xem danh sách liên hệ thuộc các dãy trọ của mình (bắt buộc đăng nhập & đúng role)
router.get('/contacts', protect, authorizeRoles('landlord'), async (req, res, next) => {
  try {
    const ownerId = req.user._id || req.user.id;
    const houses = await BoardingHouse.find({ ownerId }).select('_id');
    const houseIds = houses.map((h) => h._id);
    const rooms = await Room.find({ houseId: { $in: houseIds } }).select('_id');
    const roomIds = rooms.map((r) => r._id);

    const contacts = await Contact.find({ roomId: { $in: roomIds } })
      .populate('roomId', 'name roomNumber price area')
      .sort({ createdAt: -1 });
    res.json({ data: contacts });
  } catch (err) {
    next(err);
  }
});

// 4. Chủ trọ cập nhật trạng thái liên hệ (pending <-> contacted)
router.patch('/contacts/:id', protect, authorizeRoles('landlord'), async (req, res, next) => {
  try {
    const ownerId = req.user._id || req.user.id;
    const { id } = req.params;
    const { status } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'ID liên hệ không hợp lệ.' });
    }
    if (!VALID_CONTACT_STATUSES.includes(status)) {
      return res.status(400).json({ message: 'Trạng thái liên hệ không hợp lệ.' });
    }

    const contact = await Contact.findById(id).populate({
      path: 'roomId',
      select: 'name roomNumber price area houseId',
      populate: { path: 'houseId', select: 'ownerId' },
    });

    if (!contact) {
      return res.status(404).json({ message: 'Không tìm thấy liên hệ.' });
    }

    const houseOwnerId = contact.roomId?.houseId?.ownerId?.toString();
    if (!houseOwnerId || houseOwnerId !== ownerId.toString()) {
      return res.status(403).json({ message: 'Bạn không có quyền cập nhật liên hệ này.' });
    }

    const updated = await Contact.findByIdAndUpdate(
      id,
      { status },
      { returnDocument: 'after' }
    ).populate('roomId', 'name roomNumber price area');

    res.json({ data: updated });
  } catch (err) {
    next(err);
  }
});

export default router;
