import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import BoardingHouse from '../models/BoardingHouse.js';
import Room from '../models/Room.js';
import Contract from '../models/Contract.js';
import Invoice from '../models/Invoice.js';
import MaintenanceRequest from '../models/MaintenanceRequest.js';

/**
 * Script tạo dữ liệu mẫu để test Dashboard & Yêu cầu sửa chữa.
 * Lưu ý: chỉ chạy khi có cờ --force để tránh vô tình xóa dữ liệu chung của nhóm:
 *   cd server && node scripts/seedMember6.js --force
 */
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/quan_ly_nha_tro';

const runSeed = async () => {
  if (!process.argv.includes('--force')) {
    console.log('Hủy seed để bảo vệ dữ liệu hiện có. Nếu chắc chắn muốn tạo lại dữ liệu mẫu, chạy:');
    console.log('  node scripts/seedMember6.js --force');
    process.exit(0);
  }

  try {
    await mongoose.connect(MONGO_URI);
    console.log('Đã kết nối MongoDB thành công.');

    const passwordHash = await bcrypt.hash('123456', 10);
    const currentYear = new Date().getFullYear();

    // Xóa dữ liệu demo cũ theo đúng email mẫu (không xóa toàn bộ users của nhóm)
    await Promise.all([
      MaintenanceRequest.deleteMany({}),
      Invoice.deleteMany({}),
      Contract.deleteMany({}),
      Room.deleteMany({}),
      BoardingHouse.deleteMany({}),
      User.deleteMany({
        email: { $in: ['chutro@demo.com', 'nguoithue1@demo.com', 'nguoithue2@demo.com'] },
      }),
    ]);

    // 1. Tạo Users đúng schema hiện tại (dùng trường `name`)
    const [landlord, tenant1, tenant2] = await User.insertMany([
      {
        name: 'Nguyễn Văn Chủ Trọ',
        email: 'chutro@demo.com',
        password: passwordHash,
        phone: '0901234567',
        role: 'landlord',
      },
      {
        name: 'Trần Thị Thuê 1',
        email: 'nguoithue1@demo.com',
        password: passwordHash,
        phone: '0912345678',
        role: 'tenant',
      },
      {
        name: 'Lê Văn Thuê 2',
        email: 'nguoithue2@demo.com',
        password: passwordHash,
        phone: '0987654321',
        role: 'tenant',
      },
    ]);

    // 2. Tạo Dãy trọ
    const house = await BoardingHouse.create({
      name: 'Nhà trọ Ánh Dương - Cơ sở 1',
      address: 'Số 12 ngõ 68 Cầu Giấy, Hà Nội',
      ownerId: landlord._id,
      electricPrice: 3800,
      waterPrice: 25000,
      serviceFee: 150000,
    });

    // 3. Tạo 4 Phòng trọ đủ 3 trạng thái
    const [room101, room102] = await Room.insertMany([
      {
        houseId: house._id,
        roomNumber: 'P101',
        name: 'P101',
        price: 3500000,
        area: 25,
        status: 'Đang thuê',
        description: 'Phòng khép kín, có ban công',
      },
      {
        houseId: house._id,
        roomNumber: 'P102',
        name: 'P102',
        price: 4200000,
        area: 30,
        status: 'Đang thuê',
        description: 'Phòng rộng, đầy đủ điều hòa nóng lạnh',
      },
      {
        houseId: house._id,
        roomNumber: 'P201',
        name: 'P201',
        price: 3200000,
        area: 22,
        status: 'Trống',
        description: 'Phòng tầng 2 thoáng mát',
      },
      {
        houseId: house._id,
        roomNumber: 'P202',
        name: 'P202',
        price: 3600000,
        area: 26,
        status: 'Đang sửa',
        description: 'Đang sơn lại tường',
      },
    ]);

    // 4. Tạo 2 Hợp đồng đúng schema hiện tại (room, tenant, landlord, rent, status)
    const [contract1, contract2] = await Contract.insertMany([
      {
        room: room101._id,
        tenant: tenant1._id,
        landlord: landlord._id,
        startDate: new Date(`${currentYear}-01-01`),
        endDate: new Date(`${currentYear}-12-31`),
        deposit: 3500000,
        rent: 3500000,
        status: 'Hiệu lực',
      },
      {
        room: room102._id,
        tenant: tenant2._id,
        landlord: landlord._id,
        startDate: new Date(`${currentYear}-01-01`),
        endDate: new Date(`${currentYear}-12-31`),
        deposit: 4200000,
        rent: 4200000,
        status: 'Hiệu lực',
      },
    ]);

    // 5. Tạo Hóa đơn mẫu (đã thu + chưa thu để vẽ biểu đồ 12 tháng & bảng phòng nợ)
    const invoices = [];
    for (let m = 1; m <= 10; m += 1) {
      invoices.push({
        roomId: room101._id,
        contractId: contract1._id,
        month: m,
        year: currentYear,
        oldElectric: 100 + (m - 1) * 80,
        newElectric: 100 + m * 80,
        oldWater: 10 + (m - 1) * 4,
        newWater: 10 + m * 4,
        totalAmount: 3500000 + 80 * 3800 + 4 * 25000 + 150000,
        isPaid: m <= 9,
      });

      invoices.push({
        roomId: room102._id,
        contractId: contract2._id,
        month: m,
        year: currentYear,
        oldElectric: 200 + (m - 1) * 110,
        newElectric: 200 + m * 110,
        oldWater: 20 + (m - 1) * 5,
        newWater: 20 + m * 5,
        totalAmount: 4200000 + 110 * 3800 + 5 * 25000 + 150000,
        isPaid: m <= 8,
      });
    }
    await Invoice.insertMany(invoices);

    // 6. Tạo Yêu cầu sửa chữa mẫu đủ 3 trạng thái
    await MaintenanceRequest.insertMany([
      {
        roomId: room101._id,
        tenantId: tenant1._id,
        title: 'Vòi sen phòng tắm bị rỉ nước',
        description: 'Vòi sen bị rỉ nước liên tục ở khớp nối, nhờ chủ trọ gọi thợ thay gioăng.',
        imageUrl: '',
        status: 'Mới',
      },
      {
        roomId: room102._id,
        tenantId: tenant2._id,
        title: 'Điều hòa không mát',
        description: 'Bật 20 độ nhưng chỉ có gió nhẹ, có thể cần bơm gas hoặc vệ sinh lưới lọc.',
        imageUrl: '',
        status: 'Đang xử lý',
      },
      {
        roomId: room101._id,
        tenantId: tenant1._id,
        title: 'Cháy bóng đèn ban công',
        description: 'Bóng đèn tuýp ngoài ban công bị nhấp nháy rồi tắt hẳn.',
        imageUrl: '',
        status: 'Xong',
      },
    ]);

    console.log('Seed dữ liệu mẫu thành công!');
    console.log('Tài khoản Chủ trọ:    chutro@demo.com / 123456');
    console.log('Tài khoản Người thuê: nguoithue1@demo.com / 123456 | nguoithue2@demo.com / 123456');
    process.exit(0);
  } catch (err) {
    console.error('Lỗi seed:', err.message);
    process.exit(1);
  }
};

runSeed();
