import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import axiosClient from '../api/axiosClient';
import useDebounce from '../hooks/useDebounce';
import {
  IconSearch,
  IconArrowDown,
  IconMapPin,
  IconMaximize,
  IconLayers,
  IconUsers,
  IconCheck,
  IconPhone,
} from '../components/common/Icons';
import '../styles/GuestPortal.css';

const getRoomTitle = (room) => room?.name || room?.roomNumber || 'Phòng trọ';

const readStoredUser = () => {
  try {
    const raw = JSON.parse(
      localStorage.getItem('userInfo') || localStorage.getItem('user') || 'null'
    );
    return raw?.user || raw || null;
  } catch {
    return null;
  }
};

const GuestPortal = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const currentUser = user?.user || user || readStoredUser() || null;
  const isTenant = currentUser?.role === 'tenant';
  const isGuest = !currentUser?.role;

  // Khi vào với vai trò khách: hiển thị lời chào + nút "Xem danh sách phòng trống"
  // Khi vào với vai trò người thuê: hiện thẳng danh sách phòng trống
  const [showRoomList, setShowRoomList] = useState(!isGuest);
  const roomListSectionRef = useRef(null);
  const scrollTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current);
    };
  }, []);

  // Thông tin hồ sơ mới nhất của người thuê (để gửi tự động khi bấm Liên hệ)
  const [tenantProfile, setTenantProfile] = useState(isTenant ? currentUser : null);
  const [sendingRoomId, setSendingRoomId] = useState(null);
  const [sentRoomIds, setSentRoomIds] = useState([]);
  const [contactFeedback, setContactFeedback] = useState(null); // { type, text, roomId, needProfile }

  // Bộ lọc & phân trang
  const [search, setSearch] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [minArea, setMinArea] = useState('');
  const [maxArea, setMaxArea] = useState('');
  const [page, setPage] = useState(1);

  const debouncedSearch = useDebounce(search, 500);

  // Dữ liệu phòng
  const [rooms, setRooms] = useState([]);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);

  // Form liên hệ dành riêng cho Khách vãng lai
  const [selectedRoom, setSelectedRoom] = useState(null);
  const [form, setForm] = useState({ fullName: '', phone: '', message: '' });
  const [errors, setErrors] = useState({});
  const [notice, setNotice] = useState('');

  // Tải hồ sơ mới nhất nếu là người thuê (phòng khi vừa cập nhật tên/SĐT ở trang Cá nhân)
  useEffect(() => {
    if (!isTenant) return;
    let cancelled = false;
    axiosClient
      .get('/auth/profile')
      .then((res) => {
        if (!cancelled && res.data?.data) {
          setTenantProfile(res.data.data);
        }
      })
      .catch(() => {
        // Fallback sang thông tin đang lưu trong AuthContext / localStorage
        if (!cancelled) setTenantProfile(currentUser);
      });
    return () => {
      cancelled = true;
    };
  }, [isTenant]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, minPrice, maxPrice, minArea, maxArea]);

  useEffect(() => {
    let cancelled = false;
    const fetchRooms = async () => {
      setLoading(true);
      try {
        const params = { page, limit: 6 };
        if (debouncedSearch) params.search = debouncedSearch;
        if (minPrice) params.minPrice = minPrice;
        if (maxPrice) params.maxPrice = maxPrice;
        if (minArea) params.minArea = minArea;
        if (maxArea) params.maxArea = maxArea;

        const res = await axiosClient.get('/public/rooms', { params });
        const json = res.data || {};
        if (!cancelled) {
          setRooms(json.data || []);
          setTotalPages(Math.max(1, json.pagination?.totalPages || 1));
        }
      } catch (err) {
        console.error('Lỗi tải phòng:', err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchRooms();
    return () => {
      cancelled = true;
    };
  }, [debouncedSearch, minPrice, maxPrice, minArea, maxArea, page]);

  const handleRevealRooms = () => {
    setShowRoomList(true);
    if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current);
    scrollTimerRef.current = setTimeout(() => {
      roomListSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  };

  // Gửi liên hệ 1-click tự động cho Người thuê (không cần điền form)
  const handleTenantQuickContact = async (room) => {
    const title = getRoomTitle(room);
    const profile = tenantProfile || currentUser || {};
    const fullName = (
      profile.name ||
      profile.fullName ||
      profile.email?.split('@')[0] ||
      'Người thuê'
    ).trim();
    const rawPhone = (profile.phone || '').trim();
    const phone = rawPhone.replace(/[\s.-]/g, '');
    const email = (profile.email || '').trim();

    if (!phone) {
      setContactFeedback({
        type: 'error',
        roomId: room._id,
        needProfile: true,
        text: 'Tài khoản của bạn chưa có số điện thoại để chủ trọ gọi lại. Vui lòng cập nhật SĐT ở mục Thông tin cá nhân trước khi gửi liên hệ.',
      });
      return;
    }

    setSendingRoomId(room._id);
    setContactFeedback(null);

    try {
      const autoMessage = `[Người thuê trong hệ thống] ${fullName}${
        email ? ` (${email})` : ''
      } muốn liên hệ thuê phòng ${title}.`;

      await axiosClient.post('/public/contacts', {
        fullName,
        phone,
        message: autoMessage,
        roomId: room._id,
      });

      setSentRoomIds((prev) => (prev.includes(room._id) ? prev : [...prev, room._id]));
      setContactFeedback({
        type: 'success',
        roomId: room._id,
        needProfile: false,
        text: `Đã tự động gửi yêu cầu thuê Phòng ${title} cho chủ trọ (${fullName} • ${phone}).`,
      });
    } catch (err) {
      setContactFeedback({
        type: 'error',
        roomId: room._id,
        needProfile: false,
        text:
          err.response?.data?.message ||
          'Gửi liên hệ thất bại, vui lòng thử lại.',
      });
    } finally {
      setSendingRoomId(null);
    }
  };

  // Validate & gửi form dành riêng cho Khách vãng lai
  const validate = () => {
    const newErrors = {};
    if (!form.fullName.trim()) newErrors.fullName = 'Vui lòng nhập họ tên';
    if (!/^(0|\+84)[0-9]{9}$/.test(form.phone.trim())) {
      newErrors.phone = 'Số điện thoại không hợp lệ (VD: 0912345678)';
    }
    if (!form.message.trim()) newErrors.message = 'Vui lòng nhập lời nhắn';
    return newErrors;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const newErrors = validate();
    setErrors(newErrors);
    if (Object.keys(newErrors).length > 0) return;

    try {
      await axiosClient.post('/public/contacts', {
        ...form,
        roomId: selectedRoom._id,
      });
      setNotice('Gửi lời nhắn thành công! Chủ trọ sẽ sớm liên hệ lại.');
      setForm({ fullName: '', phone: '', message: '' });
    } catch (err) {
      setNotice(
        err.response?.data?.message || 'Gửi thất bại, vui lòng thử lại.'
      );
    }
  };

  const openModal = (room) => {
    const title = getRoomTitle(room);
    setSelectedRoom(room);
    setForm({ fullName: '', phone: '', message: `Mình muốn hỏi thuê phòng ${title}.` });
    setErrors({});
    setNotice('');
  };

  const activeName =
    tenantProfile?.name ||
    tenantProfile?.fullName ||
    currentUser?.name ||
    currentUser?.email?.split('@')[0] ||
    '';
  const activePhone = tenantProfile?.phone || currentUser?.phone || '';
  const activeEmail = tenantProfile?.email || currentUser?.email || '';

  return (
    <div className="gp-container">
      {/* Banner chào dành riêng cho Khách chưa đăng nhập */}
      {isGuest && (
        <section className="gp-hero-card">
          <div className="gp-hero-badge">HỆ THỐNG QUẢN LÝ & TÌM KIẾM NHÀ TRỌ</div>
          <h1 className="gp-hero-title">Xin chào bạn!</h1>
          <p className="gp-hero-desc">
            Khám phá các phòng trọ đang trống với thông tin minh bạch về giá thuê, diện tích, tiện nghi
            và gửi yêu cầu xem phòng trực tiếp tới chủ trọ.
          </p>

          <div className="gp-hero-actions">
            <button type="button" className="gp-cta-btn" onClick={handleRevealRooms}>
              <IconSearch size={18} />
              <span>Xem danh sách phòng trống</span>
              <span className="gp-cta-arrow">
                <IconArrowDown size={17} />
              </span>
            </button>
          </div>
        </section>
      )}

      {/* Header gọn cho Người thuê hiển thị thông tin sẽ tự động gửi */}
      {isTenant && (
        <section className="gp-tenant-header">
          <div>
            <h2 className="gp-title" style={{ marginBottom: 6 }}>
              Phòng Trọ Đang Trống
            </h2>
            <p className="gp-tenant-sub">
              Chỉ cần bấm <strong>Liên hệ</strong> — hệ thống tự động gửi thông tin cá nhân của bạn tới chủ trọ, không cần điền lại form.
            </p>
          </div>

          <div className="gp-auto-info">
            <div className="gp-auto-info-text">
              <span>Thông tin gửi tự động:</span>
              <strong>
                {activeName} • {activePhone || 'Chưa có SĐT'}
                {activeEmail ? ` • ${activeEmail}` : ''}
              </strong>
            </div>
            <button
              type="button"
              className="gp-profile-link-btn"
              onClick={() => navigate('/profile')}
            >
              {activePhone ? 'Chỉnh sửa' : 'Cập nhật SĐT'}
            </button>
          </div>
        </section>
      )}

      {/* DANH SÁCH ĐẦY ĐỦ CÁC PHÒNG TRỐNG */}
      {(showRoomList || isTenant) && (
        <div ref={roomListSectionRef} className="gp-rooms-section">
          {isGuest && <h2 className="gp-title">Danh Sách Phòng Trọ Trống</h2>}

          {/* Thông báo kết quả gửi liên hệ nhanh cho Người thuê */}
          {isTenant && contactFeedback && (
            <div
              className={`gp-notice ${
                contactFeedback.type === 'error' ? 'gp-notice-error' : ''
              }`}
              role="status"
            >
              <span>{contactFeedback.text}</span>
              {contactFeedback.needProfile && (
                <button
                  type="button"
                  className="gp-profile-link-btn"
                  onClick={() => navigate('/profile')}
                >
                  Đi tới Thông tin cá nhân
                </button>
              )}
            </div>
          )}

          {/* Bộ lọc tìm kiếm */}
          <div className="gp-filters">
            <div className="gp-field">
              <label htmlFor="search">Tìm kiếm</label>
              <input
                id="search"
                type="text"
                placeholder="Tên phòng, mô tả..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <div className="gp-field">
              <label htmlFor="minPrice">Giá từ (VNĐ)</label>
              <input
                id="minPrice"
                type="number"
                placeholder="1500000"
                value={minPrice}
                onChange={(e) => setMinPrice(e.target.value)}
              />
            </div>

            <div className="gp-field">
              <label htmlFor="maxPrice">Giá đến (VNĐ)</label>
              <input
                id="maxPrice"
                type="number"
                placeholder="5000000"
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
              />
            </div>

            <div className="gp-field">
              <label htmlFor="minArea">Diện tích từ (m²)</label>
              <input
                id="minArea"
                type="number"
                placeholder="15"
                value={minArea}
                onChange={(e) => setMinArea(e.target.value)}
              />
            </div>

            <div className="gp-field">
              <label htmlFor="maxArea">Diện tích đến (m²)</label>
              <input
                id="maxArea"
                type="number"
                placeholder="40"
                value={maxArea}
                onChange={(e) => setMaxArea(e.target.value)}
              />
            </div>
          </div>

          {/* Danh sách thẻ phòng đầy đủ thông tin */}
          {loading ? (
            <p className="gp-status">Đang tải danh sách phòng...</p>
          ) : rooms.length === 0 ? (
            <p className="gp-status">Không tìm thấy phòng trống phù hợp.</p>
          ) : (
            <div className="gp-grid">
              {rooms.map((room) => {
                const isSending = sendingRoomId === room._id;
                const isSent = sentRoomIds.includes(room._id);

                return (
                  <div key={room._id} className="gp-card">
                    <div>
                      <div className="gp-card-top">
                        <h3>Phòng {getRoomTitle(room)}</h3>
                        <span className="gp-status-pill">Còn trống</span>
                      </div>

                      {room.houseId?.name && (
                        <p className="gp-meta">
                          <IconMapPin size={15} className="gp-inline-icon" />
                          <span>
                            <strong>{room.houseId.name}</strong>
                            {room.houseId.address ? ` — ${room.houseId.address}` : ''}
                          </span>
                        </p>
                      )}

                      <p className="gp-price">
                        {Number(room.price).toLocaleString('vi-VN')} đ/tháng
                      </p>

                      <div className="gp-specs">
                        <span className="gp-spec-item">
                          <IconMaximize size={14} className="gp-inline-icon" />
                          Diện tích: <strong>{room.area || 20} m²</strong>
                        </span>
                        <span className="gp-spec-item">
                          <IconLayers size={14} className="gp-inline-icon" />
                          Tầng {room.floor || 1}
                        </span>
                        <span className="gp-spec-item">
                          <IconUsers size={14} className="gp-inline-icon" />
                          Tối đa {room.maxOccupants || 2} người
                        </span>
                      </div>

                      {room.amenities?.length > 0 && (
                        <div className="gp-amenities">
                          {room.amenities.map((am) => (
                            <span key={am} className="gp-amenity-chip">
                              <IconCheck size={12} /> {am}
                            </span>
                          ))}
                        </div>
                      )}

                      <p className="gp-desc">
                        <strong>Mô tả:</strong>{' '}
                        {room.description || 'Phòng sạch sẽ, thoáng mát, giờ giấc tự do.'}
                      </p>
                    </div>

                    {isTenant ? (
                      <button
                        type="button"
                        className={`gp-btn ${isSent ? 'gp-btn-sent' : ''}`}
                        disabled={isSending || isSent}
                        onClick={() => handleTenantQuickContact(room)}
                      >
                        {isSending ? (
                          'Đang gửi thông tin...'
                        ) : isSent ? (
                          <>
                            <IconCheck size={16} /> Đã gửi liên hệ cho chủ trọ
                          </>
                        ) : (
                          <>
                            <IconPhone size={15} /> Liên hệ thuê phòng
                          </>
                        )}
                      </button>
                    ) : (
                      <button type="button" className="gp-btn" onClick={() => openModal(room)}>
                        Thuê phòng
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Phân trang */}
          <div className="gp-pagination">
            <button disabled={page <= 1} onClick={() => setPage(page - 1)}>
              Trước
            </button>
            <span>
              Trang {page} / {totalPages}
            </span>
            <button disabled={page >= totalPages} onClick={() => setPage(page + 1)}>
              Sau
            </button>
          </div>
        </div>
      )}

      {/* MODAL FORM THUÊ PHÒNG (CHỈ DÀNH CHO KHÁCH CHƯA ĐĂNG NHẬP) */}
      {isGuest && selectedRoom && (
        <div className="gp-modal-bg" onClick={() => setSelectedRoom(null)}>
          <div className="gp-modal gp-modal-wide" onClick={(e) => e.stopPropagation()}>
            <div className="gp-modal-split">
              <div className="gp-modal-left">
                <h2>Đăng ký thuê: Phòng {getRoomTitle(selectedRoom)}</h2>
                <p className="gp-modal-sub">
                  Giá thuê:{' '}
                  <strong>{Number(selectedRoom.price).toLocaleString('vi-VN')} đ/tháng</strong> • Diện
                  tích: <strong>{selectedRoom.area || 20} m²</strong>
                </p>

                {notice && <p className="gp-notice">{notice}</p>}

                <form onSubmit={handleSubmit} noValidate>
                  <div className="gp-field">
                    <label htmlFor="fullName">Họ và tên *</label>
                    <input
                      id="fullName"
                      placeholder="Nhập họ tên của bạn"
                      value={form.fullName}
                      onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                    />
                    {errors.fullName && <span className="gp-error">{errors.fullName}</span>}
                  </div>

                  <div className="gp-field">
                    <label htmlFor="phone">Số điện thoại *</label>
                    <input
                      id="phone"
                      placeholder="VD: 0912345678"
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    />
                    {errors.phone && <span className="gp-error">{errors.phone}</span>}
                  </div>

                  <div className="gp-field">
                    <label htmlFor="message">Lời nhắn *</label>
                    <textarea
                      id="message"
                      rows="3"
                      value={form.message}
                      onChange={(e) => setForm({ ...form, message: e.target.value })}
                    />
                    {errors.message && <span className="gp-error">{errors.message}</span>}
                  </div>

                  <div className="gp-modal-actions">
                    <button
                      type="button"
                      className="gp-btn-cancel"
                      onClick={() => setSelectedRoom(null)}
                    >
                      Đóng
                    </button>
                    <button type="submit" className="gp-btn">
                      Gửi yêu cầu thuê
                    </button>
                  </div>
                </form>
              </div>

              <div className="gp-modal-right">
                <div className="gp-auth-promo-icon">🏢</div>
                <h3>Dành cho thành viên hệ thống</h3>
                <p className="gp-auth-promo-text">
                  Nếu bạn là <strong>Chủ trọ</strong> hoặc <strong>Khách thuê</strong>, hãy{' '}
                  <button
                    type="button"
                    className="gp-inline-auth-btn login"
                    onClick={() => {
                      setSelectedRoom(null);
                      navigate('/login');
                    }}
                  >
                    Đăng nhập
                  </button>{' '}
                  hoặc{' '}
                  <button
                    type="button"
                    className="gp-inline-auth-btn register"
                    onClick={() => {
                      setSelectedRoom(null);
                      navigate('/register');
                    }}
                  >
                    Đăng ký
                  </button>{' '}
                  để theo dõi hợp đồng thuê phòng, hóa đơn điện nước hàng tháng và gửi yêu cầu sửa chữa trực tuyến!
                </p>

                <ul className="gp-auth-promo-list">
                  <li>✓ Xem chi tiết hợp đồng & thời hạn thuê</li>
                  <li>✓ Tra cứu hóa đơn điện nước minh bạch</li>
                  <li>✓ Gửi yêu cầu sửa chữa kèm hình ảnh</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default GuestPortal;
