import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import User from '../models/User.js';

// GET /api/auth/profile - Xem toàn bộ thông tin cá nhân của tài khoản đang đăng nhập
export const getProfile = async (req, res, next) => {
  try {
    const userId = req.user._id || req.user.id;
    const user = await User.findById(userId).select('-password');
    if (!user) {
      return res.status(404).json({ message: 'Không tìm thấy tài khoản.' });
    }

    const stats = {};
    if (user.role === 'landlord') {
      const House = mongoose.models.BoardingHouse;
      const Contract = mongoose.models.Contract;
      if (House) stats.totalHouses = await House.countDocuments({ ownerId: userId });
      if (Contract) {
        stats.activeContracts = await Contract.countDocuments({
          landlord: userId,
          status: { $in: ['Hiệu lực', 'active'] },
        });
      }
    } else if (user.role === 'tenant') {
      const Contract = mongoose.models.Contract;
      if (Contract) {
        stats.activeContracts = await Contract.countDocuments({
          $or: [{ tenant: userId }, { tenantId: userId }],
          status: { $in: ['Hiệu lực', 'active'] },
        });
      }
    }

    res.json({ data: user, stats });
  } catch (err) {
    next(err);
  }
};

// PUT /api/auth/profile - Cập nhật họ tên & số điện thoại (không cho tự đổi role/email)
export const updateProfile = async (req, res, next) => {
  try {
    const userId = req.user._id || req.user.id;
    const { name, fullName, phone } = req.body;
    const displayName = (name || fullName || '').trim();

    if (!displayName) {
      return res.status(400).json({ message: 'Họ và tên không được để trống.' });
    }
    if (phone && !/^(0|\+84)[0-9]{9}$/.test(phone.trim())) {
      return res.status(400).json({ message: 'Số điện thoại không hợp lệ (VD: 0912345678).' });
    }

    const updates = { name: displayName };
    if (User.schema.path('fullName')) updates.fullName = displayName;
    if (phone !== undefined) updates.phone = phone.trim();

    const updated = await User.findByIdAndUpdate(
      userId,
      { $set: updates },
      { returnDocument: 'after' }
    ).select('-password');

    if (!updated) {
      return res.status(404).json({ message: 'Không tìm thấy tài khoản.' });
    }

    res.json({ message: 'Cập nhật thông tin cá nhân thành công!', data: updated });
  } catch (err) {
    next(err);
  }
};

// PUT /api/auth/change-password - Đổi mật khẩu (dùng findByIdAndUpdate để tránh hash lặp)
export const changePassword = async (req, res, next) => {
  try {
    const userId = req.user._id || req.user.id;
    const { currentPassword, newPassword, confirmPassword } = req.body;

    if (!currentPassword || !newPassword || !confirmPassword) {
      return res.status(400).json({ message: 'Vui lòng nhập đầy đủ các trường mật khẩu.' });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ message: 'Mật khẩu mới phải có ít nhất 6 ký tự.' });
    }
    if (newPassword !== confirmPassword) {
      return res.status(400).json({ message: 'Xác nhận mật khẩu mới không khớp.' });
    }
    if (currentPassword === newPassword) {
      return res.status(400).json({ message: 'Mật khẩu mới phải khác mật khẩu hiện tại.' });
    }

    const user = await User.findById(userId).select('+password');
    if (!user || !user.password) {
      return res.status(404).json({ message: 'Không tìm thấy thông tin mật khẩu tài khoản.' });
    }

    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: 'Mật khẩu hiện tại không chính xác.' });
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await User.findByIdAndUpdate(userId, { $set: { password: hashedPassword } });

    res.json({ message: 'Đổi mật khẩu thành công!' });
  } catch (err) {
    next(err);
  }
};
