import mongoose from 'mongoose';
import Invoice from '../models/Invoice.js';
import Contract from '../models/Contract.js';
import Room from '../models/Room.js';
import { calculateInvoice, calcServiceItems } from '../utils/invoiceCalculator.js';

const getHouseModelName = () => {
  if (mongoose.models.BoardingHouse) return 'BoardingHouse';
  if (mongoose.models.House) return 'House';
  return null;
};

const getRoomPopulate = (selectFields = '') => {
  const houseModel = getHouseModelName();
  const base = { path: 'roomId', strictPopulate: false };
  if (selectFields) base.select = selectFields;
  if (houseModel) {
    base.populate = { path: 'houseId', model: houseModel, strictPopulate: false };
  }
  return base;
};

const getContractPopulate = () => ({
  path: 'contractId',
  strictPopulate: false,
  populate: [
    { path: 'tenant', select: 'name fullName phone email', strictPopulate: false },
    { path: 'tenantId', select: 'name fullName phone email', strictPopulate: false },
  ],
});

// Tương thích mọi kiểu lưu trạng thái hiệu lực hợp đồng của TV4
const ACTIVE_CONTRACT_FILTER = {
  $or: [
    { status: 'Hiệu lực' },
    { status: 'active' },
    { isActive: true },
  ],
};

const parseNonEmptyNumber = (val) => {
  if (val === '' || val === null || val === undefined) return NaN;
  return Number(val);
};

// Chuẩn hóa dữ liệu trả về để InvoiceTable & InvoiceDetailModal đọc được cả tenant lẫn tenantId
const normalizeInvoice = (invDoc) => {
  const inv = invDoc.toObject ? invDoc.toObject() : { ...invDoc };
  if (inv.contractId && !inv.contractId.tenantId && inv.contractId.tenant) {
    inv.contractId.tenantId = inv.contractId.tenant;
  }
  return inv;
};

// 1. Lấy danh sách phòng đang có hợp đồng hiệu lực để nhập chỉ số
export const getRoomsForBilling = async (req, res, next) => {
  try {
    if (req.user.role !== 'landlord') {
      return res.status(403).json({ message: 'Chỉ chủ trọ mới có quyền chốt chỉ số.' });
    }

    const month = Number(req.query.month);
    const year = Number(req.query.year);
    const prevMonth = month === 1 ? 12 : month - 1;
    const prevYear = month === 1 ? year - 1 : year;
    const houseModel = getHouseModelName();

    const contractQuery = {
      ...ACTIVE_CONTRACT_FILTER,
      landlord: req.user._id,
    };

    const roomPopulateOpts = houseModel
      ? { populate: { path: 'houseId', model: houseModel, strictPopulate: false }, strictPopulate: false }
      : { strictPopulate: false };

    const contracts = await Contract.find(contractQuery)
      .populate({ path: 'room', ...roomPopulateOpts })
      .populate({ path: 'roomId', ...roomPopulateOpts })
      .populate({ path: 'tenant', select: 'name fullName', strictPopulate: false })
      .populate({ path: 'tenantId', select: 'name fullName', strictPopulate: false });

    const rows = await Promise.all(
      contracts
        .filter((c) => c.room || c.roomId)
        .map(async (c) => {
          const room = c.room || c.roomId;
          const tenant = c.tenant || c.tenantId;
          const house = room.houseId || {};
          const amenities = Array.isArray(room.amenities) ? room.amenities : [];
          const defaultOccupants =
            Number.isInteger(c.occupants) && c.occupants >= 0 ? c.occupants : 1;

          const { items: serviceItems, totalFee: computedServiceFee } = calcServiceItems(
            amenities,
            defaultOccupants
          );

          const [billed, prevInv] = await Promise.all([
            Invoice.findOne({ roomId: room._id, month, year }),
            Invoice.findOne({ roomId: room._id, month: prevMonth, year: prevYear }),
          ]);

          return {
            roomId: room._id,
            roomNumber: room.roomNumber || room.name || 'Phòng',
            houseName: house.name || '',
            tenantName: tenant?.name || tenant?.fullName || 'Khách thuê',
            monthlyRent: c.rent ?? c.monthlyRent ?? room.price ?? 0,
            electricPrice: house.electricPrice ?? 3500, // giữ để tương thích form cũ nếu chưa sửa
            electricPricingMode: 'tiered',
            waterPrice: house.waterPrice ?? 20000,
            amenities,
            occupants: defaultOccupants,
            serviceItems,
            serviceFee: computedServiceFee,
            oldElectric: prevInv ? prevInv.newElectric : 0,
            oldWater: prevInv ? prevInv.newWater : 0,
            alreadyBilled: Boolean(billed),
          };
        })
    );

    res.status(200).json({ data: rows });
  } catch (err) {
    next(err);
  }
};

// 2. Chốt điện nước hàng loạt & Server tự tính tiền bậc thang + dịch vụ theo tích chọn
export const createBulkInvoices = async (req, res, next) => {
  try {
    if (req.user.role !== 'landlord') {
      return res.status(403).json({ message: 'Chỉ chủ trọ mới có quyền tạo hóa đơn.' });
    }

    const month = Number(req.body.month);
    const year = Number(req.body.year);
    const { records } = req.body;
    const houseModel = getHouseModelName();

    if (!Number.isInteger(month) || month < 1 || month > 12 || !Number.isInteger(year) || year < 2000) {
      return res.status(400).json({ message: 'Tháng hoặc năm lập hóa đơn không hợp lệ.' });
    }

    if (!Array.isArray(records) || records.length === 0) {
      return res.status(400).json({ message: 'Danh sách chỉ số gửi lên không hợp lệ.' });
    }

    const rowErrors = {};
    const validDocs = [];

    for (const item of records) {
      const { roomId, oldElectric, newElectric, oldWater, newWater, occupants } = item;

      if (!mongoose.Types.ObjectId.isValid(roomId)) {
        rowErrors[roomId || 'unknown'] = 'Mã phòng không hợp lệ.';
        continue;
      }

      const oldE = parseNonEmptyNumber(oldElectric);
      const newE = parseNonEmptyNumber(newElectric);
      const oldW = parseNonEmptyNumber(oldWater);
      const newW = parseNonEmptyNumber(newWater);
      const occ =
        occupants === '' || occupants === null || occupants === undefined
          ? 1
          : Number(occupants);

      const errs = [];

      if (Number.isNaN(oldE) || Number.isNaN(newE) || oldE < 0 || newE < 0 || newE < oldE) {
        errs.push('Chỉ số điện mới phải >= chỉ số cũ và >= 0.');
      }

      if (Number.isNaN(oldW) || Number.isNaN(newW) || oldW < 0 || newW < 0 || newW < oldW) {
        errs.push('Chỉ số nước mới phải >= chỉ số cũ và >= 0.');
      }

      if (!Number.isInteger(occ) || occ < 0) {
        errs.push('Số người ở thực tế phải là số nguyên >= 0.');
      }

      const roomQuery = Room.findById(roomId);
      if (houseModel) {
        roomQuery.populate({ path: 'houseId', model: houseModel, strictPopulate: false });
      }

      const [contract, existed, room] = await Promise.all([
        Contract.findOne({
          $and: [
            { $or: [{ room: roomId }, { roomId }] },
            { landlord: req.user._id },
            ACTIVE_CONTRACT_FILTER,
          ],
        }),
        Invoice.findOne({ roomId, month, year }),
        roomQuery,
      ]);

      if (!contract) errs.push('Phòng chưa có hợp đồng hiệu lực thuộc quản lý của bạn.');
      if (existed) errs.push(`Phòng đã có hóa đơn tháng ${month}/${year}.`);

      if (errs.length > 0) {
        rowErrors[roomId] = errs.join(' ');
        continue;
      }

      const house = room?.houseId || {};
      const rentAmount = contract.rent ?? contract.monthlyRent ?? room?.price ?? 0;

      let calc;
      try {
        calc = calculateInvoice({
          rent: rentAmount,
          electricOld: oldE,
          electricNew: newE,
          waterOld: oldW,
          waterNew: newW,
          waterPrice: house.waterPrice ?? 20000,
          amenities: Array.isArray(room?.amenities) ? room.amenities : [],
          occupants: occ,
        });
      } catch (calcErr) {
        rowErrors[roomId] = calcErr.message;
        continue;
      }

      validDocs.push({
        roomId,
        contractId: contract._id,
        month,
        year,
        oldElectric: calc.electricOld,
        newElectric: calc.electricNew,
        oldWater: calc.waterOld,
        newWater: calc.waterNew,
        rentAmount: calc.rent,
        occupants: calc.occupants,
        electricPricingMode: calc.electricPricingMode,
        electricUsage: calc.electricUsage,
        electricSubTotal: calc.electricSubTotal,
        electricVatRate: calc.electricVatRate,
        electricVatAmount: calc.electricVatAmount,
        electricAmount: calc.electricAmount,
        electricBreakdown: calc.electricBreakdown,
        waterUsage: calc.waterUsage,
        waterPrice: calc.waterPrice,
        waterAmount: calc.waterAmount,
        serviceItems: calc.serviceItems,
        serviceFee: calc.serviceFee,
        totalAmount: calc.totalAmount,
      });
    }

    if (Object.keys(rowErrors).length > 0) {
      return res.status(400).json({ message: 'Vui lòng sửa các dòng báo lỗi.', rowErrors });
    }

    const created = await Invoice.insertMany(validDocs);
    res.status(201).json({ message: `Đã xuất ${created.length} hóa đơn thành công.`, data: created });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(400).json({ message: 'Phòng bị trùng hóa đơn trong cùng tháng.' });
    }
    next(err);
  }
};

// 3. Lấy danh sách hóa đơn (Chủ trọ xem của mình, Người thuê chỉ xem của mình)
export const getInvoices = async (req, res, next) => {
  try {
    const { month, year } = req.query;
    const filter = {};
    if (month) filter.month = Number(month);
    if (year) filter.year = Number(year);

    if (req.user.role === 'tenant') {
      const myContracts = await Contract.find({
        $or: [{ tenant: req.user._id }, { tenantId: req.user._id }],
      }).select('_id');
      filter.contractId = { $in: myContracts.map((c) => c._id) };
    } else if (req.user.role === 'landlord') {
      const myContracts = await Contract.find({
        landlord: req.user._id,
      }).select('_id');
      filter.contractId = { $in: myContracts.map((c) => c._id) };
    }

    const invoices = await Invoice.find(filter)
      .populate(getRoomPopulate('roomNumber name price houseId amenities'))
      .populate(getContractPopulate())
      .sort({ createdAt: -1 });

    res.status(200).json({ data: invoices.map(normalizeInvoice) });
  } catch (err) {
    next(err);
  }
};

// 4. Xem chi tiết hóa đơn (Người thuê xem phòng khác -> trả lỗi 403)
export const getInvoiceById = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ message: 'Mã hóa đơn không hợp lệ.' });
    }

    const invoice = await Invoice.findById(req.params.id)
      .populate(getRoomPopulate('roomNumber name price houseId amenities'))
      .populate(getContractPopulate());

    if (!invoice) return res.status(404).json({ message: 'Không tìm thấy hóa đơn.' });

    const tenantObj = invoice.contractId?.tenant || invoice.contractId?.tenantId;
    const ownerId = tenantObj?._id?.toString() || tenantObj?.toString();

    if (req.user.role === 'tenant' && ownerId !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Bạn không có quyền xem hóa đơn của phòng khác.' });
    }

    const landlordId = invoice.contractId?.landlord?._id?.toString() || invoice.contractId?.landlord?.toString();
    if (req.user.role === 'landlord' && landlordId !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Bạn không có quyền xem hóa đơn của chủ trọ khác.' });
    }

    res.status(200).json({ data: normalizeInvoice(invoice) });
  } catch (err) {
    next(err);
  }
};

// 5. Đánh dấu đã thu tiền
export const markAsPaid = async (req, res, next) => {
  try {
    if (req.user.role !== 'landlord') {
      return res.status(403).json({ message: 'Chỉ chủ trọ mới có quyền xác nhận thanh toán.' });
    }
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Mã hóa đơn không hợp lệ.' });
    }

    const existing = await Invoice.findById(req.params.id).populate('contractId', 'landlord');
    if (!existing) return res.status(404).json({ message: 'Không tìm thấy hóa đơn.' });

    const landlordId =
      existing.contractId?.landlord?._id?.toString() || existing.contractId?.landlord?.toString();
    if (!landlordId || landlordId !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Bạn không có quyền xác nhận hóa đơn của chủ trọ khác.' });
    }

    const invoice = await Invoice.findByIdAndUpdate(
      req.params.id,
      { isPaid: true },
      { returnDocument: 'after' }
    );
    res.status(200).json({ message: 'Đã cập nhật trạng thái thu tiền.', data: invoice });
  } catch (err) {
    next(err);
  }
};
