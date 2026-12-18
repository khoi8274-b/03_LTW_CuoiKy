import mongoose from 'mongoose';
import Room from '../models/Room.js';
import Invoice from '../models/Invoice.js';
import Contract from '../models/Contract.js';
import User from '../models/User.js';
import MaintenanceRequest from '../models/MaintenanceRequest.js';

const getHouseModel = () => mongoose.models.BoardingHouse || mongoose.models.House || null;

// [GET] /api/dashboard?year=2026 - Thống kê Dashboard cho Chủ trọ bằng Aggregation Pipeline
export const getLandlordDashboard = async (req, res, next) => {
  try {
    const rawOwnerId = req.user?._id || req.user?.id;
    const ownerId =
      rawOwnerId && mongoose.Types.ObjectId.isValid(rawOwnerId)
        ? new mongoose.Types.ObjectId(rawOwnerId)
        : null;
    const selectedYear = Number(req.query.year) || new Date().getFullYear();

    const HouseModel = getHouseModel();
    let roomIds = [];

    if (HouseModel && ownerId) {
      const houses = await HouseModel.find({
        $or: [
          { ownerId },
          { owner: ownerId },
          { landlordId: ownerId },
          { landlord: ownerId },
        ],
      }).select('_id');
      const houseIds = houses.map((h) => h._id);
      if (houseIds.length > 0) {
        const rooms = await Room.find({ houseId: { $in: houseIds } }).select('_id');
        roomIds = rooms.map((r) => r._id);
      }
    }

    // 1. Thống kê số lượng phòng theo trạng thái
    const roomStatsAgg = await Room.aggregate([
      { $match: { _id: { $in: roomIds } } },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
        },
      },
    ]);

    const roomSummary = {
      totalRooms: roomIds.length,
      availableRooms: 0,
      rentedRooms: 0,
      maintenanceRooms: 0,
    };

    roomStatsAgg.forEach(({ _id, count }) => {
      if (_id === 'Trống' || _id === 'available') roomSummary.availableRooms += count;
      if (_id === 'Đang thuê' || _id === 'rented' || _id === 'occupied') roomSummary.rentedRooms += count;
      if (_id === 'Đang sửa' || _id === 'maintenance') roomSummary.maintenanceRooms += count;
    });

    // 2. Doanh thu theo từng tháng trong năm (giữ revenue chỉ tính hóa đơn đã thu tiền)
    const monthlyRevenueAgg = await Invoice.aggregate([
      {
        $match: {
          roomId: { $in: roomIds },
          year: selectedYear,
        },
      },
      {
        $group: {
          _id: '$month',
          revenue: {
            $sum: { $cond: [{ $eq: ['$isPaid', true] }, '$totalAmount', 0] },
          },
          unpaidRevenue: {
            $sum: { $cond: [{ $eq: ['$isPaid', true] }, 0, '$totalAmount'] },
          },
          paidInvoicesCount: {
            $sum: { $cond: [{ $eq: ['$isPaid', true] }, 1, 0] },
          },
          unpaidInvoicesCount: {
            $sum: { $cond: [{ $eq: ['$isPaid', true] }, 0, 1] },
          },
        },
      },
      {
        $project: {
          _id: 0,
          month: '$_id',
          revenue: 1,
          unpaidRevenue: 1,
          paidInvoicesCount: 1,
          unpaidInvoicesCount: 1,
        },
      },
      { $sort: { month: 1 } },
    ]);

    const monthlyRevenue = Array.from({ length: 12 }, (_, idx) => {
      const monthNum = idx + 1;
      const found = monthlyRevenueAgg.find((item) => item.month === monthNum);
      const revenue = found ? found.revenue : 0;
      const unpaidRevenue = found ? found.unpaidRevenue : 0;
      return {
        month: monthNum,
        revenue,
        unpaidRevenue,
        totalBilled: revenue + unpaidRevenue,
        paidInvoicesCount: found ? found.paidInvoicesCount : 0,
        unpaidInvoicesCount: found ? found.unpaidInvoicesCount : 0,
      };
    });

    // 3. Danh sách phòng đang nợ tiền (isPaid: false)
    const unpaidPipeline = [
      {
        $match: {
          roomId: { $in: roomIds },
          isPaid: false,
        },
      },
      {
        $lookup: {
          from: Room.collection.name,
          localField: 'roomId',
          foreignField: '_id',
          as: 'room',
        },
      },
      { $unwind: '$room' },
    ];

    if (HouseModel) {
      unpaidPipeline.push(
        {
          $lookup: {
            from: HouseModel.collection.name,
            localField: 'room.houseId',
            foreignField: '_id',
            as: 'house',
          },
        },
        { $unwind: { path: '$house', preserveNullAndEmptyArrays: true } }
      );
    }

    unpaidPipeline.push(
      {
        $lookup: {
          from: Contract.collection.name,
          localField: 'contractId',
          foreignField: '_id',
          as: 'contract',
        },
      },
      { $unwind: { path: '$contract', preserveNullAndEmptyArrays: true } },
      // Bắt cả 2 tên trường contract.tenantId và contract.tenant, ép kiểu an toàn sang ObjectId
      {
        $addFields: {
          candidateTenantIds: {
            $filter: {
              input: [
                {
                  $convert: {
                    input: '$contract.tenantId',
                    to: 'objectId',
                    onError: null,
                    onNull: null,
                  },
                },
                {
                  $convert: {
                    input: '$contract.tenant',
                    to: 'objectId',
                    onError: null,
                    onNull: null,
                  },
                },
              ],
              as: 'tid',
              cond: { $ne: ['$$tid', null] },
            },
          },
        },
      },
      {
        $lookup: {
          from: User.collection.name,
          localField: 'candidateTenantIds',
          foreignField: '_id',
          as: 'tenantDocs',
        },
      },
      {
        $addFields: {
          tenant: { $arrayElemAt: ['$tenantDocs', 0] },
        },
      },
      // Lọc bỏ chuỗi rỗng/khoảng trắng để không che mất trường có dữ liệu thật
      {
        $addFields: {
          resolvedTenantName: {
            $let: {
              vars: {
                fn: {
                  $trim: {
                    input: {
                      $convert: { input: '$tenant.fullName', to: 'string', onError: '', onNull: '' },
                    },
                  },
                },
                n: {
                  $trim: {
                    input: {
                      $convert: { input: '$tenant.name', to: 'string', onError: '', onNull: '' },
                    },
                  },
                },
              },
              in: { $cond: [{ $ne: ['$$fn', ''] }, '$$fn', '$$n'] },
            },
          },
          resolvedTenantPhone: {
            $let: {
              vars: {
                p1: {
                  $trim: {
                    input: {
                      $convert: { input: '$tenant.phone', to: 'string', onError: '', onNull: '' },
                    },
                  },
                },
                p2: {
                  $trim: {
                    input: {
                      $convert: { input: '$tenant.phoneNumber', to: 'string', onError: '', onNull: '' },
                    },
                  },
                },
              },
              in: { $cond: [{ $ne: ['$$p1', ''] }, '$$p1', '$$p2'] },
            },
          },
        },
      },
      { $sort: { year: 1, month: 1 } },
      {
        $group: {
          _id: '$roomId',
          roomNumber: { $first: { $ifNull: ['$room.roomNumber', '$room.name'] } },
          houseName: { $first: { $ifNull: ['$house.name', 'Khu trọ'] } },
          tenantNames: { $push: '$resolvedTenantName' },
          tenantPhones: { $push: '$resolvedTenantPhone' },
          totalDebt: { $sum: '$totalAmount' },
          unpaidCount: { $sum: 1 },
          unpaidMonths: {
            $push: {
              invoiceId: '$_id',
              month: '$month',
              year: '$year',
              amount: '$totalAmount',
            },
          },
        },
      },
      {
        $addFields: {
          tenantName: {
            $ifNull: [
              {
                $arrayElemAt: [
                  {
                    $filter: {
                      input: '$tenantNames',
                      as: 'n',
                      cond: { $ne: ['$$n', ''] },
                    },
                  },
                  -1,
                ],
              },
              '',
            ],
          },
          tenantPhone: {
            $ifNull: [
              {
                $arrayElemAt: [
                  {
                    $filter: {
                      input: '$tenantPhones',
                      as: 'p',
                      cond: { $ne: ['$$p', ''] },
                    },
                  },
                  -1,
                ],
              },
              '',
            ],
          },
        },
      },
      { $project: { tenantNames: 0, tenantPhones: 0 } },
      { $sort: { totalDebt: -1 } }
    );

    const unpaidRoomsAgg = await Invoice.aggregate(unpaidPipeline);

    // 4. Đếm sự cố sửa chữa theo trạng thái
    const maintenanceStatsAgg = await MaintenanceRequest.aggregate([
      { $match: { roomId: { $in: roomIds } } },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
        },
      },
    ]);

    const maintenanceSummary = {
      newCount: 0,
      inProgressCount: 0,
      doneCount: 0,
    };

    maintenanceStatsAgg.forEach(({ _id, count }) => {
      if (_id === 'Mới') maintenanceSummary.newCount = count;
      if (_id === 'Đang xử lý') maintenanceSummary.inProgressCount = count;
      if (_id === 'Xong') maintenanceSummary.doneCount = count;
    });

    return res.status(200).json({
      year: selectedYear,
      roomSummary,
      maintenanceSummary,
      monthlyRevenue,
      unpaidRooms: unpaidRoomsAgg,
    });
  } catch (error) {
    next(error);
  }
};
