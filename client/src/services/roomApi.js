import { createSlice, configureStore } from '@reduxjs/toolkit';
import axiosClient from '../api/axiosClient';

const prefix = axiosClient.defaults?.baseURL?.endsWith('/api') ? '' : '/api';

export const roomApi = {
  // Quản lý Dãy trọ
  getHouses: async () => {
    const res = await axiosClient.get(`${prefix}/houses`);
    return res.data;
  },
  createHouse: async (payload) => {
    const res = await axiosClient.post(`${prefix}/houses`, payload);
    return res.data;
  },
  updateHouse: async (id, payload) => {
    const res = await axiosClient.put(`${prefix}/houses/${id}`, payload);
    return res.data;
  },
  deleteHouse: async (id) => {
    const res = await axiosClient.delete(`${prefix}/houses/${id}`);
    return res.data;
  },

  // Quản lý Phòng trọ
  getRooms: async ({ houseId = '', status = '', search = '' } = {}) => {
    const params = {};
    if (houseId) params.houseId = houseId;
    if (status) params.status = status;
    if (search) params.search = search;
    const res = await axiosClient.get(`${prefix}/rooms`, { params });
    return res.data;
  },
  createRoom: async (payload) => {
    const res = await axiosClient.post(`${prefix}/rooms`, payload);
    return res.data;
  },
  updateRoom: async (id, payload) => {
    const res = await axiosClient.put(`${prefix}/rooms/${id}`, payload);
    return res.data;
  },
  updateRoomStatus: async (id, status) => {
    const res = await axiosClient.patch(`${prefix}/rooms/${id}/status`, { status });
    return res.data;
  },
  deleteRoom: async (id) => {
    const res = await axiosClient.delete(`${prefix}/rooms/${id}`);
    return res.data;
  },
};

// Redux Toolkit quản lý state nghiệp vụ Dãy trọ & Phòng trọ (không tạo thêm file mới)
const roomSlice = createSlice({
  name: 'roomManagement',
  initialState: {
    houses: [],
    rooms: [],
    selectedHouseId: '',
    statusFilter: '',
    searchTerm: '',
  },
  reducers: {
    setHouses: (state, action) => {
      state.houses = action.payload;
    },
    setRooms: (state, action) => {
      state.rooms = action.payload;
    },
    setSelectedHouseId: (state, action) => {
      state.selectedHouseId = action.payload;
    },
    setStatusFilter: (state, action) => {
      state.statusFilter = action.payload;
    },
    setSearchTerm: (state, action) => {
      state.searchTerm = action.payload;
    },
  },
});

export const {
  setHouses,
  setRooms,
  setSelectedHouseId,
  setStatusFilter,
  setSearchTerm,
} = roomSlice.actions;

export const store = configureStore({
  reducer: {
    roomManagement: roomSlice.reducer,
  },
});

export default store;
