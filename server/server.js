import "dotenv/config";
import express from "express";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";
import connectDB from "./config/db.js";
import authRoutes from "./routes/authRoutes.js";
import guestPortalRoutes from "./routes/guestPortalRoutes.js";
import houseRoutes from "./routes/houseRoutes.js";
import roomRoutes from "./routes/roomRoutes.js";
import contractRoutes from "./routes/contractRoutes.js";
import invoiceRoutes from "./routes/invoiceRoutes.js";
import dashboardRoutes from "./routes/dashboardRoutes.js";
import maintenanceRoutes from "./routes/maintenanceRoutes.js";
import { notFound, errorHandler } from "./middlewares/errorMiddleware.js";

connectDB();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(cors());
app.use(express.json());

// Cho phép frontend truy cập ảnh sự cố đã upload
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// Routes của cả 6 thành viên
app.use("/api/auth", authRoutes);
app.use("/api", guestPortalRoutes);
app.use("/api/houses", houseRoutes);
app.use("/api/rooms", roomRoutes);
app.use("/api/contracts", contractRoutes);
app.use("/api/invoices", invoiceRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/maintenances", maintenanceRoutes);

// Bắt lỗi 404 & lỗi hệ thống (LUÔN ĐỂ Ở CUỐI CÙNG)
app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
