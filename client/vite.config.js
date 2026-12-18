import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    allowedHosts: true, // Tránh lỗi "Blocked request" khi mở qua link tunnel ở một số bản Vite
    proxy: {
      '/api': {
        target: 'http://localhost:5000', // Đổi 5000 thành đúng port backend của bạn
        changeOrigin: true,
      },
    },
  },
});