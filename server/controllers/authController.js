import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";

const generateToken = (id, role) => {
  return jwt.sign({ id, role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "7d",
  });
};

export const register = async (req, res, next) => {
  try {
    const { name, fullName, email, password, phone, role } = req.body;
    const displayName = (fullName || name || "").trim();
    const normalizedEmail = (email || "").trim().toLowerCase();
    const trimmedPhone = (phone || "").trim();

    if (!displayName || !normalizedEmail || !password || !trimmedPhone) {
      res.status(400);
      throw new Error("Vui lòng điền đầy đủ thông tin bắt buộc");
    }

    if (String(password).length < 6) {
      res.status(400);
      throw new Error("Mật khẩu phải có ít nhất 6 ký tự");
    }

    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      res.status(400);
      throw new Error("Email này đã được sử dụng");
    }

    // Chặn tự đăng ký quyền admin qua API
    const safeRole = role === "landlord" ? "landlord" : "tenant";

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);
    const user = await User.create({
      name: displayName,
      email: normalizedEmail,
      password: hashedPassword,
      phone: trimmedPhone,
      role: safeRole,
    });

    res.status(201).json({
      success: true,
      data: {
        _id: user._id,
        name: user.name,
        fullName: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        token: generateToken(user._id, user.role),
      },
    });
  } catch (error) {
    next(error);
  }
};

export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const normalizedEmail = (email || "").trim().toLowerCase();

    if (!normalizedEmail || !password) {
      res.status(400);
      throw new Error("Vui lòng nhập email và mật khẩu");
    }

    const user = await User.findOne({ email: normalizedEmail });
    if (!user || !(await bcrypt.compare(password, user.password))) {
      res.status(401);
      throw new Error("Email hoặc mật khẩu không chính xác");
    }

    res.status(200).json({
      success: true,
      data: {
        _id: user._id,
        name: user.name,
        fullName: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        token: generateToken(user._id, user.role),
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getMe = async (req, res) => {
  res.status(200).json({ success: true, data: req.user });
};
