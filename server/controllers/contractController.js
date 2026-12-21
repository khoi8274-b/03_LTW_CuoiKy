import mongoose from 'mongoose';
import Contract from '../models/Contract.js';
import Room from '../models/Room.js';
import BoardingHouse from '../models/BoardingHouse.js';
import User from '../models/User.js';

// POST /api/contracts  (Chủ trọ)
export const createContract = async (req, res, next) => {
  try {
    const landlordId = req.user._id || req.user.id;
    const { roomId, tenantId, startDate, endDate, rent, deposit = 0 } = req.body;

    if (!roomId || !tenantId || !startDate || !endDate) {
      return res.status(400).json({
        message: 'Vui lòng nhập đủ phòng, người thuê, ngày bắt đầu và ngày kết thúc',
      });
    }
    if (!mongoose.Types.ObjectId.isValid(roomId) || !mongoose.Types.ObjectId.isValid(tenantId)) {
      return res.status(400).json({ message: 'Mã phòng hoặc người thuê không hợp lệ' });
    }
    const start = new Date(startDate);
    const end = new Date(endDate);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
      return res.status(400).json({ message: 'Ngày kết thúc phải sau ngày bắt đầu' });
    }
    if (rent !== undefined && rent !== '' && !(Number(rent) >= 0)) {
      return res.status(400).json({ message: 'Tiền thuê không hợp lệ' });
    }
    if (deposit !== undefined && deposit !== '' && !(Number(deposit) >= 0)) {
      return res.status(400).json({ message: 'Tiền cọc không hợp lệ' });
    }

    const [tenant, targetRoom] = await Promise.all([
      User.findOne({ _id: tenantId, role: 'tenant' }),
      Room.findById(roomId).populate('houseId', 'ownerId'),
    ]);

    if (!tenant) return res.status(404).json({ message: 'Không tìm thấy người thuê' });
    if (!targetRoom) return res.status(404).json({ message: 'Không tìm thấy phòng' });

    if (
      !targetRoom.houseId ||
      targetRoom.houseId.ownerId?.toString() !== landlordId.toString()
    ) {
      return res.status(403).json({ message: 'Bạn không có quyền tạo hợp đồng cho phòng của chủ trọ khác' });
    }

    const room = await Room.findOneAndUpdate(
      { _id: roomId, status: { $in: ['Trống', 'available'] } },
      { status: 'Đang thuê' },
      { returnDocument: 'after' }
    );

    if (!room) {
      return res.status(409).json({
        message:
          targetRoom.status === 'Đang thuê'
            ? 'Phòng đang có người thuê, không thể tạo hợp đồng mới'
            : `Phòng đang ở trạng thái "${targetRoom.status}", không thể tạo hợp đồng`,
      });
    }

    let contract;
    try {
      contract = await Contract.create({
        room: room._id,
        tenant: tenant._id,
        landlord: landlordId,
        startDate: start,
        endDate: end,
        rent: rent !== undefined && rent !== '' ? Number(rent) : room.price,
        deposit: Number(deposit) || 0,
      });
    } catch (err) {
      await Room.findByIdAndUpdate(room._id, { status: 'Trống' });
      throw err;
    }

    res.status(201).json(contract);
  } catch (err) {
    next(err);
  }
};

// PATCH /api/contracts/:id/end  (Chủ trọ)
export const endContract = async (req, res, next) => {
  try {
    const landlordId = req.user._id || req.user.id;
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Mã hợp đồng không hợp lệ' });
    }

    const contract = await Contract.findOneAndUpdate(
      { _id: req.params.id, landlord: landlordId, status: 'Hiệu lực' },
      { status: 'Đã kết thúc', endedAt: new Date() },
      { returnDocument: 'after' }
    );
    if (!contract) {
      return res.status(404).json({ message: 'Không tìm thấy hợp đồng hoặc hợp đồng đã kết thúc' });
    }

    await Room.findByIdAndUpdate(contract.room, { status: 'Trống' });
    res.json(contract);
  } catch (err) {
    next(err);
  }
};

// Tự động kết thúc các hợp đồng đã quá hạn (theo ngày thực tế múi giờ Việt Nam)
// Giữ nguyên hoàn toàn schema/tên trường: status -> 'Đã kết thúc', endedAt -> now
const getTodayStartUTCForVN = (now = new Date()) => {
  const vnDateStr = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
  return new Date(`${vnDateStr}T00:00:00.000Z`);
};

const expireOverdueContracts = async (scopeFilter = {}) => {
  const now = new Date();
  const todayMidnightUTC = getTodayStartUTCForVN(now);

  const overdue = await Contract.find({
    ...scopeFilter,
    status: 'Hiệu lực',
    endDate: { $lt: todayMidnightUTC },
  }).select('_id room');

  if (overdue.length === 0) return 0;

  const overdueIds = overdue.map((c) => c._id);
  const affectedRoomIds = [...new Set(overdue.map((c) => String(c.room)).filter(Boolean))];

  await Contract.updateMany(
    { _id: { $in: overdueIds }, status: 'Hiệu lực' },
    { $set: { status: 'Đã kết thúc', endedAt: now } }
  );

  // Chỉ trả phòng về "Trống" nếu phòng đang "Đang thuê" và không còn hợp đồng "Hiệu lực" nào khác
  await Promise.all(
    affectedRoomIds.map(async (roomId) => {
      const stillActive = await Contract.exists({ room: roomId, status: 'Hiệu lực' });
      if (!stillActive) {
        await Room.findOneAndUpdate(
          { _id: roomId, status: 'Đang thuê' },
          { status: 'Trống' }
        );
      }
    })
  );

  return overdueIds.length;
};

// GET /api/contracts  (Chủ trọ: danh sách hợp đồng của mình)
export const getLandlordContracts = async (req, res, next) => {
  try {
    const landlordId = req.user._id || req.user.id;
    await expireOverdueContracts({ landlord: landlordId });

    const contracts = await Contract.find({ landlord: landlordId })
      .populate('room', 'name roomNumber price area status')
      .populate('tenant', 'name email phone')
      .sort({ createdAt: -1 });
    res.json(contracts);
  } catch (err) {
    next(err);
  }
};

// GET /api/contracts/options  (Chủ trọ: dữ liệu cho form tạo hợp đồng)
export const getOptions = async (req, res, next) => {
  try {
    const landlordId = req.user._id || req.user.id;
    await expireOverdueContracts({ landlord: landlordId });

    const houses = await BoardingHouse.find({ ownerId: landlordId }).select('_id');
    const houseIds = houses.map((h) => h._id);

    const roomFilter = {
      status: { $in: ['Trống', 'available'] },
      houseId: { $in: houseIds },
    };

    const [rooms, tenants] = await Promise.all([
      Room.find(roomFilter)
        .populate('houseId', 'name')
        .select('name roomNumber price area status houseId')
        .sort({ roomNumber: 1, name: 1 }),
      User.find({ role: 'tenant' }).select('name email'),
    ]);

    res.json({ rooms, tenants });
  } catch (err) {
    next(err);
  }
};

// GET /api/contracts/my  (Người thuê: lấy hợp đồng kèm thông tin dãy trọ & phòng)
export const getMyContracts = async (req, res, next) => {
  try {
    const userId = req.user._id || req.user.id;
    const houseModel = mongoose.models.BoardingHouse
      ? 'BoardingHouse'
      : mongoose.models.House
      ? 'House'
      : null;

    const roomPopulate = {
      path: 'room',
      select: 'name roomNumber price area floor maxOccupants status amenities description houseId',
      strictPopulate: false,
    };

    if (houseModel) {
      roomPopulate.populate = {
        path: 'houseId',
        model: houseModel,
        select: 'name address electricPrice waterPrice serviceFee',
        strictPopulate: false,
      };
    }

    const tenantConditions = [{ tenant: userId }];
    if (Contract.schema.path('tenantId')) {
      tenantConditions.push({ tenantId: userId });
    }
    const query =
      tenantConditions.length === 1 ? tenantConditions[0] : { $or: tenantConditions };

    await expireOverdueContracts(query);

    const contracts = await Contract.find(query)
      .populate(roomPopulate)
      .populate('landlord', 'name fullName phone email')
      .sort({ createdAt: -1 });

    res.json(contracts);
  } catch (err) {
    next(err);
  }
};
