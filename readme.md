
Trước khi chạy dự án ở máy cục bộ (local), hãy đảm bảo máy đã cài đặt:
- Node.js phiên bản `v18.x` trở lên (khuyến nghị `v20 LTS`).
- npm (đi kèm khi cài Node.js).
- Git để clone mã nguồn.
- Tài khoản MongoDB Atlas (hoặc MongoDB cài cục bộ) để lấy chuỗi kết nối `MONGO_URI`.

---
Hướng dẫn chạy app.

### Bước 1: Clone mã nguồn

```bash
git clone https://github.com/khoi8274-b/03_LTW_CuoiKy.git
cd 03_LTW_CuoiKy
```

### Bước 2: Cấu hình và chạy Backend (`server/`)

1. Di chuyển vào thư mục `server` và cài đặt thư viện:
   ```bash
   cd server
   npm install
   ```

2. Tạo file `.env` trong thư mục `server/` (dựa trên file `server/.env.example`):
   ```env
   PORT=5000
   MONGO_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/<dbname>?retryWrites=true&w=majority
   JWT_SECRET=chuoi_bi_mat_ky_jwt_cua_ban
   CLIENT_URL=http://localhost:5173
   ```

3. Khởi động máy chủ Backend:
   ```bash
   # Chạy chế độ phát triển (tự động reload nếu có nodemon)
   npm run dev

   # Hoặc chạy trực tiếp bằng Node.js
   node server.js
   ```
   > Khi thành công, terminal sẽ báo đã kết nối MongoDB và server đang lắng nghe tại `http://localhost:5000`.

### Bước 3: Cấu hình và chạy Frontend (`client/`)

1. Mở một cửa sổ Terminal mới, di chuyển vào thư mục `client` và cài đặt thư viện:
   ```bash
   cd client
   npm install
   ```

2. Tạo file `.env` trong thư mục `client/` để trỏ về API Backend:
   ```env
   VITE_API_URL=http://localhost:5000/api
   ```
   *(Nếu muốn chạy Frontend local nhưng dùng dữ liệu từ Backend đã deploy trên Render, chỉ cần thay URL trên bằng link Render của nhóm).*

3. Khởi động ứng dụng React:
   ```bash
   npm run dev
   ```
   > Truy cập ứng dụng trên trình duyệt tại địa chỉ: **`http://localhost:5173`**

---

## Script seed

Dự án có sẵn các script tự động trong `server/scripts/` (lưu ý chạy từ thư mục `server/` sau khi đã cấu hình `server/.env`):

1. **Nạp dữ liệu mẫu toàn hệ thống (tài khoản, dãy trọ, hợp đồng, hóa đơn, sự cố):**
   ```bash
   cd server
   node scripts/seedMember6.js --force
   ```

2. **Tạo liên tiếp  phòng trọ với dữ liệu cố định**
   ```bash
   cd server
   node scripts/bulkRooms.js
   ```
   > Có thể mở `server/scripts/bulkRooms.js` để tùy chỉnh tên dãy trọ (`houseName`), số phòng bắt đầu (`startNumber`), số lượng (`count`), giá thuê (`price`) và trạng thái (`status`) cho khớp với schema `Room.js`.

---

## 👤 Tài khoản mẫu (sau khi chạy script seed)

| Vai trò | Email | Ghi chú |
| :--- | :--- | :--- |
| **Chủ trọ (Landlord)** | `chutro@demo.com` | Quản lý toàn bộ dãy trọ, phòng, hợp đồng, hóa đơn, thống kê |
| **Người thuê (Tenant)** | `nguoithue1@demo.com` | Xem hợp đồng, hóa đơn của mình và gửi báo cáo sự cố |

*(Hoặc bạn có thể tự đăng ký tài khoản mới trực tiếp tại trang `/register`.)*

---
Tài khoản mẫu cho từng vai trò :
Chủ trọ:
email: khoisse@gmail.com
password:aaaaaa
Khách:
email:trinhdangkhoi2006@gmail.com
password:aaaaaa


## ☁️ Lưu ý khi triển khai (Production)

- **Backend (Render):** Chọn Root Directory là `server`, Build Command là `npm install`, Start Command là `node server.js`. Khai báo đầy đủ biến `MONGO_URI`, `JWT_SECRET`, `CLIENT_URL` trong mục **Environment Variables**.
- **Frontend (Vercel):** Chọn Root Directory là `client`, Framework Preset là `Vite`, Output Directory là `dist`. Khai báo biến `VITE_API_URL` trỏ về domain Render.
- **Bảo mật:** Không commit file `.env` hoặc thư mục `server/uploads/` lên GitHub (đã được cấu hình chặn sẵn trong `.gitignore`).