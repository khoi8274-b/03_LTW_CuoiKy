import { useEffect, useState, useMemo } from 'react';
import axiosClient from '../../api/axiosClient';
import './MyRoomPage.css';

const fmtMoney = (n) => Number(n || 0).toLocaleString('vi-VN') + ' đ';
const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('vi-VN') : '—');
const getRoomName = (room) => room?.roomNumber || room?.name || 'Phòng';

const NO_HOUSE_KEY = '__no_house__';

// Chuẩn hóa chữ tiếng Việt (bỏ dấu, ký tự đặc biệt) để khớp linh hoạt với tên checkbox
const normalizeKey = (str = '') =>
  String(str)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

const PAID_SERVICE_DEFS = [
  {
    key: 'wifi',
    icon: '📶',
    label: 'Wi-Fi',
    priceText: '100.000 đ/phòng',
    aliases: ['wifi', 'wi fi', 'internet'],
  },
  {
    key: 'parking',
    icon: '🛵',
    label: 'Nhà xe',
    priceText: '50.000 đ/người',
    aliases: ['nha xe', 'gui xe', 'de xe', 'bai xe', 'cho de xe', 'gui xe may', 'de xe may'],
  },
  {
    key: 'washing',
    icon: '🧺',
    label: 'Máy giặt',
    priceText: '40.000 đ/người',
    aliases: ['may giat', 'may giat chung', 'giat chung'],
  },
  {
    key: 'cleaning',
    icon: '🧹',
    label: 'Vệ sinh chung',
    priceText: '50.000 đ/tháng',
    aliases: ['ve sinh chung', 'don ve sinh', 've sinh', 'phi ve sinh'],
  },
];

const findPaidService = (amenity) => {
  const norm = normalizeKey(amenity);
  // Tránh nhận nhầm "Vệ sinh khép kín" thành "Vệ sinh chung"
  if (!norm || norm.includes('khep kin')) return null;
  const compact = norm.replace(/\s+/g, '');
  return (
    PAID_SERVICE_DEFS.find((svc) =>
      svc.aliases.some((alias) => {
        const aliasCompact = alias.replace(/\s+/g, '');
        return norm === alias || compact === aliasCompact;
      })
    ) || null
  );
};

export default function MyRoomPage() {
  const [contracts, setContracts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Lọc trạng thái hợp đồng & sắp xếp
  const [statusFilter, setStatusFilter] = useState('active'); // active | all
  const [houseSort, setHouseSort] = useState('name_asc');
  const [roomSort, setRoomSort] = useState('name_asc');
  const [selectedHouseId, setSelectedHouseId] = useState('');
  const [selectedContractId, setSelectedContractId] = useState('');

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const res = await axiosClient.get('/contracts/my');
        const list = Array.isArray(res.data) ? res.data : res.data?.data || [];
        setContracts(list);
        const hasActive = list.some((c) => ['Hiệu lực', 'active'].includes(c.status));
        if (!hasActive && list.length > 0) setStatusFilter('all');
      } catch (err) {
        setError(err.response?.data?.message || 'Không tải được thông tin phòng của bạn.');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  // Lọc hợp đồng theo tab Hiệu lực / Tất cả
  const visibleContracts = useMemo(() => {
    if (statusFilter === 'all') return contracts;
    return contracts.filter((c) => ['Hiệu lực', 'active'].includes(c.status) || c.isActive);
  }, [contracts, statusFilter]);

  // Gom nhóm hợp đồng theo từng Dãy trọ & sắp xếp
  const houseGroups = useMemo(() => {
    const map = new Map();

    visibleContracts.forEach((c) => {
      const room = c.room || c.roomId;
      if (!room) return;
      const house = room.houseId;
      const key = house?._id || NO_HOUSE_KEY;
      if (!map.has(key)) {
        map.set(key, {
          id: key,
          name: house?.name || 'Dãy trọ chung / Chưa phân dãy',
          address: house?.address || '',
          electricPrice: house?.electricPrice ?? 3500,
          waterPrice: house?.waterPrice ?? 20000,
          serviceFee: house?.serviceFee ?? 0,
          items: [],
        });
      }
      map.get(key).items.push(c);
    });

    const list = Array.from(map.values());
    list.sort((a, b) => {
      if (houseSort === 'name_desc') return b.name.localeCompare(a.name, 'vi');
      if (houseSort === 'count_desc') return b.items.length - a.items.length;
      return a.name.localeCompare(b.name, 'vi');
    });
    return list;
  }, [visibleContracts, houseSort]);

  // Tự chọn dãy trọ đầu tiên khi có dữ liệu
  useEffect(() => {
    if (houseGroups.length === 0) {
      setSelectedHouseId('');
      return;
    }
    if (!houseGroups.some((g) => g.id === selectedHouseId)) {
      setSelectedHouseId(houseGroups[0].id);
    }
  }, [houseGroups, selectedHouseId]);

  const currentHouse = useMemo(
    () => houseGroups.find((g) => g.id === selectedHouseId) || null,
    [houseGroups, selectedHouseId]
  );

  // Sắp xếp danh sách phòng trong dãy trọ đang chọn
  const sortedRoomContracts = useMemo(() => {
    if (!currentHouse) return [];
    const arr = [...currentHouse.items];
    arr.sort((a, b) => {
      const ra = a.room || a.roomId || {};
      const rb = b.room || b.roomId || {};
      const na = getRoomName(ra);
      const nb = getRoomName(rb);
      const pa = Number(a.rent ?? a.monthlyRent ?? ra.price ?? 0);
      const pb = Number(b.rent ?? b.monthlyRent ?? rb.price ?? 0);
      const aa = Number(ra.area || 0);
      const ab = Number(rb.area || 0);

      switch (roomSort) {
        case 'name_desc':
          return nb.localeCompare(na, 'vi');
        case 'price_asc':
          return pa - pb;
        case 'price_desc':
          return pb - pa;
        case 'area_desc':
          return ab - aa;
        default:
          return na.localeCompare(nb, 'vi');
      }
    });
    return arr;
  }, [currentHouse, roomSort]);

  // Tự chọn phòng đầu tiên khi đổi dãy trọ
  useEffect(() => {
    if (sortedRoomContracts.length === 0) {
      setSelectedContractId('');
      return;
    }
    if (!sortedRoomContracts.some((c) => c._id === selectedContractId)) {
      setSelectedContractId(sortedRoomContracts[0]._id);
    }
  }, [sortedRoomContracts, selectedContractId]);

  const activeContract = useMemo(
    () => sortedRoomContracts.find((c) => c._id === selectedContractId) || null,
    [sortedRoomContracts, selectedContractId]
  );

  const activeRoom = activeContract?.room || activeContract?.roomId || null;
  const activeLandlord = activeContract?.landlord || {};

  // Tách dịch vụ tính phí phòng có tích & các tiện ích xanh còn lại
  const roomAmenities = Array.isArray(activeRoom?.amenities) ? activeRoom.amenities : [];
  const activePaidServices = PAID_SERVICE_DEFS.filter((svc) =>
    roomAmenities.some((am) => findPaidService(am)?.key === svc.key)
  );
  const remainingAmenities = roomAmenities.filter((am) => !findPaidService(am));

  return (
    <div className="mr-page">
      {/* Hộp tiêu đề bo góc có hiệu ứng hover */}
      <div className="mr-header-box">
        <div>
          <h2>Phòng của tôi</h2>
          <p>Chọn dãy trọ trước, sau đó chọn phòng để xem chi tiết hợp đồng & tiện nghi</p>
        </div>
        <div className="mr-status-switch">
          <button
            type="button"
            className={statusFilter === 'active' ? 'active' : ''}
            onClick={() => setStatusFilter('active')}
          >
            Đang thuê
          </button>
          <button
            type="button"
            className={statusFilter === 'all' ? 'active' : ''}
            onClick={() => setStatusFilter('all')}
          >
            Tất cả hợp đồng ({contracts.length})
          </button>
        </div>
      </div>

      {error && <div className="mr-alert mr-error">{error}</div>}

      {loading ? (
        <p className="mr-empty">Đang tải thông tin phòng thuê...</p>
      ) : houseGroups.length === 0 ? (
        <div className="mr-empty-card">
          Bạn hiện chưa có hợp đồng phòng nào ở mục này.
        </div>
      ) : (
        <>
          {/* BƯỚC 1: CHỌN & SẮP XẾP DÃY TRỌ */}
          <section className="mr-step-card">
            <div className="mr-step-head">
              <h3>1. Chọn Dãy trọ ({houseGroups.length})</h3>
              <select
                value={houseSort}
                onChange={(e) => setHouseSort(e.target.value)}
                className="mr-select"
                aria-label="Sắp xếp dãy trọ"
              >
                <option value="name_asc">Sắp xếp: Tên dãy A → Z</option>
                <option value="name_desc">Sắp xếp: Tên dãy Z → A</option>
                <option value="count_desc">Sắp xếp: Nhiều phòng nhất</option>
              </select>
            </div>

            <div className="mr-house-grid">
              {houseGroups.map((group) => (
                <button
                  key={group.id}
                  type="button"
                  className={`mr-house-chip ${group.id === selectedHouseId ? 'active' : ''}`}
                  onClick={() => setSelectedHouseId(group.id)}
                >
                  <div className="mr-house-chip-top">
                    <span className="mr-house-name">🏢 {group.name}</span>
                    <span className="mr-count-pill">{group.items.length} phòng</span>
                  </div>
                  {group.address && <div className="mr-house-addr">📍 {group.address}</div>}
                </button>
              ))}
            </div>
          </section>

          {/* BƯỚC 2: CHỌN & SẮP XẾP PHÒNG TRONG DÃY ĐÃ CHỌN */}
          {currentHouse && (
            <section className="mr-step-card">
              <div className="mr-step-head">
                <h3>2. Chọn Phòng tại “{currentHouse.name}”</h3>
                <div className="mr-room-controls">
                  <select
                    value={roomSort}
                    onChange={(e) => setRoomSort(e.target.value)}
                    className="mr-select"
                    aria-label="Sắp xếp phòng"
                  >
                    <option value="name_asc">Sắp xếp: Số phòng A → Z</option>
                    <option value="name_desc">Sắp xếp: Số phòng Z → A</option>
                    <option value="price_asc">Giá thuê tăng dần</option>
                    <option value="price_desc">Giá thuê giảm dần</option>
                    <option value="area_desc">Diện tích lớn nhất</option>
                  </select>

                  <select
                    value={selectedContractId}
                    onChange={(e) => setSelectedContractId(e.target.value)}
                    className="mr-select"
                    aria-label="Chọn phòng"
                  >
                    {sortedRoomContracts.map((c) => {
                      const r = c.room || c.roomId;
                      return (
                        <option key={c._id} value={c._id}>
                          Phòng {getRoomName(r)} — {c.status || 'Hiệu lực'}
                        </option>
                      );
                    })}
                  </select>
                </div>
              </div>

              <div className="mr-room-pills">
                {sortedRoomContracts.map((c) => {
                  const r = c.room || c.roomId;
                  const isActiveContract = ['Hiệu lực', 'active'].includes(c.status);
                  return (
                    <button
                      key={c._id}
                      type="button"
                      className={`mr-room-pill ${c._id === selectedContractId ? 'active' : ''}`}
                      onClick={() => setSelectedContractId(c._id)}
                    >
                      <span>🚪 Phòng {getRoomName(r)}</span>
                      <span className={`mr-dot ${isActiveContract ? 'on' : 'off'}`} />
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* CHI TIẾT PHÒNG ĐANG CHỌN */}
          {activeContract && activeRoom && (
            <section className="mr-detail-card">
              <div className="mr-detail-head">
                <div>
                  <div className="mr-detail-eyebrow">{currentHouse?.name}</div>
                  <h3>Phòng {getRoomName(activeRoom)}</h3>
                </div>
                <span
                  className={`mr-badge ${
                    ['Hiệu lực', 'active'].includes(activeContract.status) ? 'on' : 'off'
                  }`}
                >
                  {activeContract.status || 'Hiệu lực'}
                </span>
              </div>

              <div className="mr-detail-grid">
                <div className="mr-info-tile">
                  <span>Tiền thuê / tháng</span>
                  <strong className="mr-price">
                    {fmtMoney(activeContract.rent ?? activeContract.monthlyRent ?? activeRoom.price)}
                  </strong>
                </div>
                <div className="mr-info-tile">
                  <span>Tiền đặt cọc</span>
                  <strong>{fmtMoney(activeContract.deposit)}</strong>
                </div>
                <div className="mr-info-tile">
                  <span>Diện tích</span>
                  <strong>{activeRoom.area || 20} m²</strong>
                </div>
                <div className="mr-info-tile">
                  <span>Tầng / Sức chứa</span>
                  <strong>
                    Tầng {activeRoom.floor || 1} • Tối đa {activeRoom.maxOccupants || 2} người
                  </strong>
                </div>
                <div className="mr-info-tile">
                  <span>Thời hạn hợp đồng</span>
                  <strong>
                    {fmtDate(activeContract.startDate)} → {fmtDate(activeContract.endDate)}
                  </strong>
                </div>
                <div className="mr-info-tile">
                  <span>Chủ trọ liên hệ</span>
                  <strong>
                    {activeLandlord.name || activeLandlord.fullName || 'Chủ trọ'}
                    {activeLandlord.phone ? ` — ${activeLandlord.phone}` : ''}
                  </strong>
                </div>
              </div>

              {(currentHouse || activePaidServices.length > 0) && (
                <div className="mr-rates-row">
                  {currentHouse && (
                    <>
                      <span>⚡ Điện: <strong>{fmtMoney(currentHouse.electricPrice)}/kWh</strong></span>
                      <span>💧 Nước: <strong>{fmtMoney(currentHouse.waterPrice)}/m³</strong></span>
                    </>
                  )}
                  {activePaidServices.map((svc) => (
                    <span key={svc.key}>
                      {svc.icon} {svc.label}: <strong>{svc.priceText}</strong>
                    </span>
                  ))}
                </div>
              )}

              {remainingAmenities.length > 0 && (
                <div className="mr-amenities">
                  {remainingAmenities.map((am) => (
                    <span key={am} className="mr-amenity">✓ {am}</span>
                  ))}
                </div>
              )}

              {activeRoom.description && (
                <p className="mr-desc">
                  <strong>Mô tả phòng:</strong> {activeRoom.description}
                </p>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}