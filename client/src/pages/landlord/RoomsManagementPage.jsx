import { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  roomApi,
  setHouses,
  setRooms,
  setSelectedHouseId,
  setStatusFilter,
  setSearchTerm,
} from '../../services/roomApi';
import { useFetch } from '../../hooks/useDebounce';
import './RoomsManagementPage.css';

const AMENITY_PRESETS = [
  'Điều hòa',
  'Nóng lạnh',
  'Giường tủ',
  'Wi-Fi',
  'Ban công',
  'Máy giặt chung',
  'Khóa vân tay',
  'Chỗ để xe',
];

const INITIAL_HOUSE_FORM = {
  name: '',
  address: '',
  electricPrice: 3500,
  waterPrice: 20000,
  serviceFee: 100000,
  description: '',
};

const INITIAL_ROOM_FORM = {
  houseId: '',
  roomNumber: '',
  floor: 1,
  area: 20,
  maxOccupants: 2,
  price: 2500000,
  status: 'Trống',
  amenities: ['Điều hòa', 'Nóng lạnh', 'Wi-Fi'],
  imageUrl: '',
  description: '',
};

const formatCurrency = (num) => `${Number(num || 0).toLocaleString('vi-VN')} đ`;

const RoomsManagementPage = () => {
  const dispatch = useDispatch();
  const { houses, rooms, selectedHouseId, statusFilter, searchTerm } = useSelector(
    (state) => state.roomManagement
  );

  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });
  const toastTimerRef = useRef(null);

  // Modal Dãy trọ
  const [houseModalOpen, setHouseModalOpen] = useState(false);
  const [editingHouse, setEditingHouse] = useState(null);
  const [houseForm, setHouseForm] = useState(INITIAL_HOUSE_FORM);

  // Modal Phòng trọ
  const [roomModalOpen, setRoomModalOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState(null);
  const [roomForm, setRoomForm] = useState(INITIAL_ROOM_FORM);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const showMessage = (type, text) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setFeedback({ type, text });
    toastTimerRef.current = setTimeout(() => setFeedback({ type: '', text: '' }), 4000);
  };

  const {
    loading,
    error: fetchError,
    refetch: fetchData,
  } = useFetch(async () => {
    const [houseRes, roomRes] = await Promise.all([
      roomApi.getHouses(),
      roomApi.getRooms({
        houseId: selectedHouseId,
        status: statusFilter,
        search: searchTerm,
      }),
    ]);
    const nextHouses = houseRes.data || [];
    const nextRooms = roomRes.data || [];
    dispatch(setHouses(nextHouses));
    dispatch(setRooms(nextRooms));
    return { houses: nextHouses, rooms: nextRooms };
  }, [selectedHouseId, statusFilter, searchTerm]);

  // Thống kê nhanh
  const summary = {
    total: rooms.length,
    available: rooms.filter((r) => r.status === 'Trống').length,
    rented: rooms.filter((r) => r.status === 'Đang thuê').length,
    maintenance: rooms.filter((r) => r.status === 'Đang sửa').length,
  };

  // --- Xử lý Dãy trọ ---
  const openCreateHouse = () => {
    setEditingHouse(null);
    setHouseForm(INITIAL_HOUSE_FORM);
    setHouseModalOpen(true);
  };

  const openEditHouse = (e, house) => {
    e.stopPropagation();
    setEditingHouse(house);
    setHouseForm({
      name: house.name || '',
      address: house.address || '',
      electricPrice: house.electricPrice ?? 3500,
      waterPrice: house.waterPrice ?? 20000,
      serviceFee: house.serviceFee ?? 100000,
      description: house.description || '',
    });
    setHouseModalOpen(true);
  };

  const handleSaveHouse = async (e) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      if (editingHouse) {
        await roomApi.updateHouse(editingHouse._id, houseForm);
        showMessage('success', 'Cập nhật dãy trọ thành công');
      } else {
        await roomApi.createHouse(houseForm);
        showMessage('success', 'Thêm dãy trọ mới thành công');
      }
      setHouseModalOpen(false);
      fetchData();
    } catch (err) {
      showMessage('error', err.response?.data?.message || 'Lỗi khi lưu thông tin dãy trọ');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteHouse = async (e, house) => {
    e.stopPropagation();
    if (!window.confirm(`Xác nhận xóa dãy trọ "${house.name}" và toàn bộ phòng trống bên trong?`)) {
      return;
    }
    try {
      await roomApi.deleteHouse(house._id);
      if (selectedHouseId === house._id) dispatch(setSelectedHouseId(''));
      showMessage('success', 'Đã xóa dãy trọ');
      fetchData();
    } catch (err) {
      showMessage('error', err.response?.data?.message || 'Không thể xóa dãy trọ');
    }
  };

  // --- Xử lý Phòng trọ ---
  const openCreateRoom = () => {
    if (houses.length === 0) {
      showMessage('error', 'Bạn cần tạo ít nhất 1 dãy trọ trước khi thêm phòng');
      openCreateHouse();
      return;
    }
    setEditingRoom(null);
    setRoomForm({
      ...INITIAL_ROOM_FORM,
      houseId: selectedHouseId || houses[0]._id,
    });
    setRoomModalOpen(true);
  };

  const openEditRoom = (room) => {
    setEditingRoom(room);
    setRoomForm({
      houseId: room.houseId?._id || room.houseId || houses[0]?._id || '',
      roomNumber: room.roomNumber || room.name || '',
      floor: room.floor || 1,
      area: room.area || 20,
      maxOccupants: room.maxOccupants || 2,
      price: room.price || 0,
      status: room.status || 'Trống',
      amenities: Array.isArray(room.amenities) ? room.amenities : [],
      imageUrl: room.images?.[0] || '',
      description: room.description || '',
    });
    setRoomModalOpen(true);
  };

  const toggleAmenity = (item) => {
    setRoomForm((prev) => ({
      ...prev,
      amenities: prev.amenities.includes(item)
        ? prev.amenities.filter((a) => a !== item)
        : [...prev.amenities, item],
    }));
  };

  const handleSaveRoom = async (e) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      const payload = {
        ...roomForm,
        images: roomForm.imageUrl.trim() ? [roomForm.imageUrl.trim()] : [],
      };
      if (editingRoom) {
        await roomApi.updateRoom(editingRoom._id, payload);
        showMessage('success', 'Cập nhật thông tin phòng thành công');
      } else {
        await roomApi.createRoom(payload);
        showMessage('success', 'Thêm phòng mới thành công');
      }
      setRoomModalOpen(false);
      fetchData();
    } catch (err) {
      showMessage('error', err.response?.data?.message || 'Lỗi khi lưu thông tin phòng');
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickStatusChange = async (roomId, newStatus) => {
    try {
      await roomApi.updateRoomStatus(roomId, newStatus);
      showMessage('success', `Đã chuyển trạng thái sang "${newStatus}"`);
      fetchData();
    } catch (err) {
      showMessage('error', err.response?.data?.message || 'Không thể đổi trạng thái phòng');
    }
  };

  const handleDeleteRoom = async (room) => {
    const label = room.roomNumber || room.name;
    if (!window.confirm(`Bạn có chắc muốn xóa phòng "${label}"?`)) return;
    try {
      await roomApi.deleteRoom(room._id);
      showMessage('success', `Đã xóa phòng ${label}`);
      fetchData();
    } catch (err) {
      showMessage('error', err.response?.data?.message || 'Không thể xóa phòng');
    }
  };

  const getBadgeClass = (status) => {
    if (status === 'Đang thuê') return 'tv3-badge badge-rented';
    if (status === 'Đang sửa') return 'tv3-badge badge-maintenance';
    return 'tv3-badge badge-available';
  };

  const alertText = feedback.text || fetchError;
  const alertType = feedback.text ? feedback.type : 'error';

  return (
    <main className="tv3-container">
      {/* Header */}
      <header className="tv3-header">
        <div>
          <h1>Quản lý Dãy trọ & Phòng trọ</h1>
          <p className="tv3-subtitle">
            Thiết lập khu trọ, đơn giá điện nước và cập nhật tình trạng từng phòng
          </p>
        </div>
        <div className="tv3-header-actions">
          <button type="button" className="tv3-btn tv3-btn-outline" onClick={openCreateHouse}>
            + Thêm Dãy trọ
          </button>
          <button type="button" className="tv3-btn tv3-btn-primary" onClick={openCreateRoom}>
            + Thêm Phòng mới
          </button>
        </div>
      </header>

      {alertText && (
        <div
          role="alert"
          className={`tv3-alert ${alertType === 'error' ? 'tv3-alert-error' : 'tv3-alert-success'}`}
        >
          {alertText}
        </div>
      )}

      {/* Thống kê nhanh */}
      <section className="tv3-stats-grid" aria-label="Thống kê phòng">
        <div className="tv3-stat-card">
          <div className="tv3-stat-label">Tổng số phòng hiển thị</div>
          <div className="tv3-stat-value">{summary.total}</div>
        </div>
        <div className="tv3-stat-card">
          <div className="tv3-stat-label">Phòng trống</div>
          <div className="tv3-stat-value tv3-text-green">{summary.available}</div>
        </div>
        <div className="tv3-stat-card">
          <div className="tv3-stat-label">Đang cho thuê</div>
          <div className="tv3-stat-value tv3-text-blue">{summary.rented}</div>
        </div>
        <div className="tv3-stat-card">
          <div className="tv3-stat-label">Đang bảo trì / sửa</div>
          <div className="tv3-stat-value tv3-text-amber">{summary.maintenance}</div>
        </div>
      </section>

      {/* Khu vực chọn Dãy trọ */}
      <h2 className="tv3-section-title">Danh sách Dãy trọ ({houses.length})</h2>
      <div className="tv3-houses-bar">
        <div
          className={`tv3-house-card ${selectedHouseId === '' ? 'active' : ''}`}
          onClick={() => dispatch(setSelectedHouseId(''))}
        >
          <div className="tv3-house-top">
            <span className="tv3-house-name">Tất cả dãy trọ</span>
          </div>
          <div className="tv3-house-addr">Hiển thị toàn bộ phòng thuộc quyền quản lý</div>
        </div>

        {houses.map((house) => (
          <div
            key={house._id}
            className={`tv3-house-card ${selectedHouseId === house._id ? 'active' : ''}`}
            onClick={() => dispatch(setSelectedHouseId(house._id))}
          >
            <div className="tv3-house-top">
              <span className="tv3-house-name">{house.name}</span>
              <span className="tv3-badge badge-available">
                {house.stats?.availableRooms ?? 0}/{house.stats?.totalRooms ?? 0} trống
              </span>
            </div>
            <div className="tv3-house-addr">{house.address}</div>
            <div className="tv3-house-rates">
              <span>Điện: {formatCurrency(house.electricPrice)}/kWh</span>
              <span>Nước: {formatCurrency(house.waterPrice)}/m³</span>
            </div>
            <div className="tv3-house-actions">
              <button
                type="button"
                className="tv3-btn tv3-btn-outline tv3-btn-sm"
                onClick={(e) => openEditHouse(e, house)}
              >
                Sửa
              </button>
              <button
                type="button"
                className="tv3-btn tv3-btn-danger tv3-btn-sm"
                onClick={(e) => handleDeleteHouse(e, house)}
              >
                Xóa
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Thanh tìm kiếm & lọc trạng thái phòng */}
      <div className="tv3-filter-bar">
        <input
          type="text"
          className="tv3-input"
          aria-label="Tìm kiếm theo số phòng"
          placeholder="Tìm theo số phòng (VD: P101)..."
          value={searchTerm}
          onChange={(e) => dispatch(setSearchTerm(e.target.value))}
        />
        <div className="tv3-status-pills">
          {['', 'Trống', 'Đang thuê', 'Đang sửa'].map((st) => (
            <button
              type="button"
              key={st || 'all'}
              className={`tv3-pill ${statusFilter === st ? 'active' : ''}`}
              onClick={() => dispatch(setStatusFilter(st))}
            >
              {st || 'Tất cả trạng thái'}
            </button>
          ))}
        </div>
      </div>

      {/* Danh sách Phòng */}
      {loading ? (
        <p>Đang tải danh sách phòng...</p>
      ) : rooms.length === 0 ? (
        <p>Chưa có phòng nào phù hợp bộ lọc. Bấm "+ Thêm Phòng mới" để bắt đầu.</p>
      ) : (
        <div className="tv3-rooms-grid">
          {rooms.map((room) => (
            <div key={room._id} className="tv3-room-card">
              <div className="tv3-room-body">
                <div className="tv3-room-top">
                  <span className="tv3-room-title">Phòng {room.roomNumber || room.name}</span>
                  <span className={getBadgeClass(room.status)}>{room.status}</span>
                </div>
                <div className="tv3-room-house">
                  {room.houseId?.name || 'Chưa gắn dãy trọ'}
                </div>
                <div className="tv3-room-meta">
                  <span>Tầng {room.floor || 1}</span>
                  <span>• {room.area || 20} m²</span>
                  <span>• Tối đa {room.maxOccupants || 2} người</span>
                </div>
                <div className="tv3-room-price">{formatCurrency(room.price)} / tháng</div>
                {room.amenities?.length > 0 && (
                  <div className="tv3-amenities">
                    {room.amenities.map((am) => (
                      <span key={am} className="tv3-amenity-tag">
                        {am}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="tv3-room-footer">
                <select
                  aria-label={`Trạng thái phòng ${room.roomNumber || room.name}`}
                  className="tv3-select"
                  style={{ padding: '5px 8px', fontSize: '0.82rem' }}
                  value={room.status}
                  onChange={(e) => handleQuickStatusChange(room._id, e.target.value)}
                >
                  <option value="Trống">Trống</option>
                  <option value="Đang thuê">Đang thuê</option>
                  <option value="Đang sửa">Đang sửa</option>
                </select>

                <div className="tv3-room-actions">
                  <button
                    type="button"
                    className="tv3-btn tv3-btn-outline tv3-btn-sm"
                    onClick={() => openEditRoom(room)}
                  >
                    Sửa
                  </button>
                  <button
                    type="button"
                    className="tv3-btn tv3-btn-danger tv3-btn-sm"
                    onClick={() => handleDeleteRoom(room)}
                  >
                    Xóa
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* MODAL THÊM / SỬA DÃY TRỌ */}
      {houseModalOpen && (
        <div className="tv3-modal-backdrop" onClick={() => setHouseModalOpen(false)}>
          <div className="tv3-modal" onClick={(e) => e.stopPropagation()}>
            <h2>{editingHouse ? 'Chỉnh sửa Dãy trọ' : 'Thêm Dãy trọ mới'}</h2>
            <form onSubmit={handleSaveHouse}>
              <div className="tv3-form-group">
                <label htmlFor="house-name">Tên dãy trọ *</label>
                <input
                  id="house-name"
                  required
                  className="tv3-input"
                  placeholder="VD: Khu trọ Ngọc Thụy - Cơ sở 1"
                  value={houseForm.name}
                  onChange={(e) => setHouseForm({ ...houseForm, name: e.target.value })}
                />
              </div>

              <div className="tv3-form-group">
                <label htmlFor="house-address">Địa chỉ *</label>
                <input
                  id="house-address"
                  required
                  className="tv3-input"
                  placeholder="VD: Số 18 Ngõ 264 Ngọc Thụy, Long Biên, Hà Nội"
                  value={houseForm.address}
                  onChange={(e) => setHouseForm({ ...houseForm, address: e.target.value })}
                />
              </div>

              <div className="tv3-form-grid">
                <div className="tv3-form-group">
                  <label htmlFor="house-electric">Giá điện (đ/kWh)</label>
                  <input
                    id="house-electric"
                    type="number"
                    min="0"
                    className="tv3-input"
                    value={houseForm.electricPrice}
                    onChange={(e) => setHouseForm({ ...houseForm, electricPrice: e.target.value })}
                  />
                </div>
                <div className="tv3-form-group">
                  <label htmlFor="house-water">Giá nước (đ/m³)</label>
                  <input
                    id="house-water"
                    type="number"
                    min="0"
                    className="tv3-input"
                    value={houseForm.waterPrice}
                    onChange={(e) => setHouseForm({ ...houseForm, waterPrice: e.target.value })}
                  />
                </div>
              </div>

              <div className="tv3-form-group">
                <label htmlFor="house-service">Phí dịch vụ chung (đ/tháng)</label>
                <input
                  id="house-service"
                  type="number"
                  min="0"
                  className="tv3-input"
                  value={houseForm.serviceFee}
                  onChange={(e) => setHouseForm({ ...houseForm, serviceFee: e.target.value })}
                />
              </div>

              <div className="tv3-form-group">
                <label htmlFor="house-desc">Mô tả thêm</label>
                <textarea
                  id="house-desc"
                  rows="2"
                  className="tv3-textarea"
                  placeholder="Giờ giấc tự do, camera an ninh 24/7..."
                  value={houseForm.description}
                  onChange={(e) => setHouseForm({ ...houseForm, description: e.target.value })}
                />
              </div>

              <div className="tv3-modal-footer">
                <button
                  type="button"
                  className="tv3-btn tv3-btn-outline"
                  onClick={() => setHouseModalOpen(false)}
                >
                  Hủy
                </button>
                <button type="submit" className="tv3-btn tv3-btn-primary" disabled={submitting}>
                  {submitting ? 'Đang lưu...' : 'Lưu Dãy trọ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL THÊM / SỬA PHÒNG TRỌ */}
      {roomModalOpen && (
        <div className="tv3-modal-backdrop" onClick={() => setRoomModalOpen(false)}>
          <div className="tv3-modal" onClick={(e) => e.stopPropagation()}>
            <h2>{editingRoom ? 'Cập nhật thông tin Phòng' : 'Thêm Phòng trọ mới'}</h2>
            <form onSubmit={handleSaveRoom}>
              <div className="tv3-form-group">
                <label htmlFor="room-house">Thuộc dãy trọ *</label>
                <select
                  id="room-house"
                  required
                  className="tv3-select"
                  value={roomForm.houseId}
                  onChange={(e) => setRoomForm({ ...roomForm, houseId: e.target.value })}
                >
                  <option value="">-- Chọn dãy trọ --</option>
                  {houses.map((h) => (
                    <option key={h._id} value={h._id}>
                      {h.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="tv3-form-grid">
                <div className="tv3-form-group">
                  <label htmlFor="room-number">Số phòng / Tên phòng *</label>
                  <input
                    id="room-number"
                    required
                    className="tv3-input"
                    placeholder="VD: P101"
                    value={roomForm.roomNumber}
                    onChange={(e) => setRoomForm({ ...roomForm, roomNumber: e.target.value })}
                  />
                </div>
                <div className="tv3-form-group">
                  <label htmlFor="room-price">Giá thuê / tháng (VNĐ) *</label>
                  <input
                    id="room-price"
                    required
                    type="number"
                    min="0"
                    className="tv3-input"
                    value={roomForm.price}
                    onChange={(e) => setRoomForm({ ...roomForm, price: e.target.value })}
                  />
                </div>
              </div>

              <div className="tv3-form-grid">
                <div className="tv3-form-group">
                  <label htmlFor="room-floor">Tầng</label>
                  <input
                    id="room-floor"
                    type="number"
                    min="1"
                    className="tv3-input"
                    value={roomForm.floor}
                    onChange={(e) => setRoomForm({ ...roomForm, floor: e.target.value })}
                  />
                </div>
                <div className="tv3-form-group">
                  <label htmlFor="room-area">Diện tích (m²)</label>
                  <input
                    id="room-area"
                    type="number"
                    min="1"
                    className="tv3-input"
                    value={roomForm.area}
                    onChange={(e) => setRoomForm({ ...roomForm, area: e.target.value })}
                  />
                </div>
              </div>

              <div className="tv3-form-grid">
                <div className="tv3-form-group">
                  <label htmlFor="room-occupants">Số người tối đa</label>
                  <input
                    id="room-occupants"
                    type="number"
                    min="1"
                    className="tv3-input"
                    value={roomForm.maxOccupants}
                    onChange={(e) => setRoomForm({ ...roomForm, maxOccupants: e.target.value })}
                  />
                </div>
                <div className="tv3-form-group">
                  <label htmlFor="room-status">Trạng thái</label>
                  <select
                    id="room-status"
                    className="tv3-select"
                    value={roomForm.status}
                    onChange={(e) => setRoomForm({ ...roomForm, status: e.target.value })}
                  >
                    <option value="Trống">Trống</option>
                    <option value="Đang thuê">Đang thuê</option>
                    <option value="Đang sửa">Đang sửa</option>
                  </select>
                </div>
              </div>

              <div className="tv3-form-group">
                <label htmlFor="room-amenities-list">Tiện ích có sẵn</label>
                <div id="room-amenities-list" className="tv3-amenity-checks">
                  {AMENITY_PRESETS.map((item) => {
                    const selected = roomForm.amenities.includes(item);
                    return (
                      <span
                        key={item}
                        className={`tv3-amenity-option ${selected ? 'selected' : ''}`}
                        onClick={() => toggleAmenity(item)}
                      >
                        {selected ? '✓ ' : '+ '}
                        {item}
                      </span>
                    );
                  })}
                </div>
              </div>

              <div className="tv3-form-group">
                <label htmlFor="room-image">Link ảnh phòng (hiển thị trang khách vãng lai)</label>
                <input
                  id="room-image"
                  type="url"
                  className="tv3-input"
                  placeholder="https://..."
                  value={roomForm.imageUrl}
                  onChange={(e) => setRoomForm({ ...roomForm, imageUrl: e.target.value })}
                />
              </div>

              <div className="tv3-form-group">
                <label htmlFor="room-desc">Ghi chú / Mô tả phòng</label>
                <textarea
                  id="room-desc"
                  rows="2"
                  className="tv3-textarea"
                  placeholder="Phòng thoáng mát, cửa sổ lớn..."
                  value={roomForm.description}
                  onChange={(e) => setRoomForm({ ...roomForm, description: e.target.value })}
                />
              </div>

              <div className="tv3-modal-footer">
                <button
                  type="button"
                  className="tv3-btn tv3-btn-outline"
                  onClick={() => setRoomModalOpen(false)}
                >
                  Hủy
                </button>
                <button type="submit" className="tv3-btn tv3-btn-primary" disabled={submitting}>
                  {submitting ? 'Đang lưu...' : 'Lưu Phòng'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
};

export default RoomsManagementPage;
