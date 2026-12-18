import axios from "axios";

const rawUrl = (import.meta.env.VITE_API_URL || "").trim();
const serverOrigin = rawUrl.replace(/\/+$/, "").replace(/\/api$/, "");

const axiosClient = axios.create({
  baseURL: `${serverOrigin}/api`,
  headers: { "Content-Type": "application/json" },
});

axiosClient.interceptors.request.use((config) => {
  let parsed = null;
  try {
    const raw = localStorage.getItem("userInfo") || localStorage.getItem("user") || "null";
    parsed = JSON.parse(raw);
  } catch {
    parsed = null;
  }

  const token =
    parsed?.token ||
    parsed?.accessToken ||
    parsed?.data?.token ||
    localStorage.getItem("token");

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export default axiosClient;