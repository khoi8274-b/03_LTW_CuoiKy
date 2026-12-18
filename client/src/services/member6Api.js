const rawUrl = import.meta.env.VITE_API_URL || '';
const API_BASE = rawUrl.replace(/\/+$/, '').replace(/\/api$/, '');

const getStoredToken = () => {
  try {
    const raw =
      localStorage.getItem('userInfo') ||
      localStorage.getItem('user') ||
      'null';
    const parsed = JSON.parse(raw);
    return (
      parsed?.token ||
      parsed?.accessToken ||
      parsed?.data?.token ||
      localStorage.getItem('token') ||
      ''
    );
  } catch {
    return localStorage.getItem('token') || '';
  }
};

const getAuthHeaders = (isFormData = false) => {
  const token = getStoredToken();
  const headers = {};
  if (!isFormData) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
};

const handleResponse = async (res) => {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || `Lỗi hệ thống (${res.status})`);
  }
  return data;
};

export const getImageFullUrl = (imageUrl) => {
  if (!imageUrl) return '';
  if (imageUrl.startsWith('http')) return imageUrl;
  return `${API_BASE}${imageUrl}`;
};

export const member6Api = {
  createMaintenance: async (formData) => {
    const res = await fetch(`${API_BASE}/api/maintenances`, {
      method: 'POST',
      headers: getAuthHeaders(true),
      body: formData,
    });
    return handleResponse(res);
  },

  getMyMaintenances: async (status = '') => {
    const query = status ? `?status=${encodeURIComponent(status)}` : '';
    const res = await fetch(`${API_BASE}/api/maintenances/my-requests${query}`, {
      headers: getAuthHeaders(),
    });
    return handleResponse(res);
  },

  getLandlordMaintenances: async ({ status = '', search = '', page = 1, limit = 8 } = {}) => {
    const params = new URLSearchParams();
    if (status) params.append('status', status);
    if (search) params.append('search', search);
    params.append('page', page);
    params.append('limit', limit);

    const res = await fetch(`${API_BASE}/api/maintenances?${params.toString()}`, {
      headers: getAuthHeaders(),
    });
    return handleResponse(res);
  },

  updateMaintenanceStatus: async (id, status) => {
    const res = await fetch(`${API_BASE}/api/maintenances/${id}/status`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify({ status }),
    });
    return handleResponse(res);
  },

  getDashboard: async (year) => {
    const res = await fetch(`${API_BASE}/api/dashboard?year=${year}`, {
      headers: getAuthHeaders(),
    });
    return handleResponse(res);
  },
};