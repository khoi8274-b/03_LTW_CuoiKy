import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api from '../../api/axios';
import './ContractsPage.css';

const fmtMoney = (n) => `${Number(n || 0).toLocaleString('vi-VN')} đ`;

const fmtDate = (d) => {
  if (!d) return '—';
  const date = new Date(d);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('vi-VN');
};

const getRoomLabel = (r) => r?.roomNumber || r?.name || 'Phòng';

const toLocalDateInput = (date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const addDaysToDateInput = (dateStr, days = 1) => {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return '';
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return toLocalDateInput(dt);
};

const createDefaultForm = () => {
  const startDate = toLocalDateInput(new Date());
  const endDate = addDaysToDateInput(startDate, 1);
  return {
    roomId: '',
    tenantId: '',
    startDate,
    endDate,
    rent: '',
    deposit: '',
  };
};

const secondaryBtnStyle = {
  padding: '6px 12px',
  borderRadius: '8px',
  border: '1px solid var(--border-color)',
  background: 'transparent',
  color: 'var(--text-primary)',
  cursor: 'pointer',
  fontSize: '0.84rem',
  fontWeight: 600,
};

const actionGroupStyle = {
  display: 'flex',
  gap: '8px',
  flexWrap: 'wrap',
  alignItems: 'center',
};

const detailGridStyle = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
  gap: '12px',
  marginTop: '12px',
};

const ContractsPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const detailRef = useRef(null);

  const [contracts, setContracts] = useState([]);
  const [options, setOptions] = useState({ rooms: [], tenants: [] });
  const [form, setForm] = useState(createDefaultForm);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const [listLoading, setListLoading] = useState(true);

  const loadData = async () => {
    const [list, opts] = await Promise.all([
      api.get('/contracts'),
      api.get('/contracts/options'),
    ]);
    setContracts(Array.isArray(list.data) ? list.data : []);
    setOptions({
      rooms: opts.data?.rooms || [],
      tenants: opts.data?.tenants || [],
    });
  };

  useEffect(() => {
    let isMounted = true;

    const init = async () => {
      try {
        const [list, opts] = await Promise.all([
          api.get('/contracts'),
          api.get('/contracts/options'),
        ]);
        if (!isMounted) return;
        setContracts(Array.isArray(list.data) ? list.data : []);
        setOptions({
          rooms: opts.data?.rooms || [],
          tenants: opts.data?.tenants || [],
        });
      } catch {
        if (isMounted) setError('Không tải được dữ liệu hợp đồng');
      } finally {
        if (isMounted) setListLoading(false);
      }
    };

    init();

    return () => {
      isMounted = false;
    };
  }, []);

  const selectedContract = id
    ? contracts.find((c) => String(c._id) === String(id)) || null
    : null;

  useEffect(() => {
    if (id && detailRef.current) {
      detailRef.current.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' });
    }
  }, [id, selectedContract]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((f) => {
      const next = { ...f, [name]: value };
      if (name === 'roomId') {
        const room = options.rooms.find((r) => r._id === value);
        next.rent = room ? room.price : '';
      }
      if (name === 'startDate' && value) {
        if (!f.endDate || f.endDate <= value) {
          next.endDate = addDaysToDateInput(value, 1);
        }
      }
      return next;
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (form.startDate && form.endDate && form.endDate <= form.startDate) {
      setError('Ngày kết thúc phải sau ngày bắt đầu.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.post('/contracts', form);
      setForm(createDefaultForm());
      setSuccess('Tạo hợp đồng thành công! Trạng thái phòng đã chuyển sang "Đang thuê".');
      await loadData();

      const createdId =
        res?.data?._id || res?.data?.contract?._id || res?.data?.data?._id;
      if (createdId) {
        navigate(`/landlord/contracts/${createdId}`);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Tạo hợp đồng thất bại');
    } finally {
      setLoading(false);
    }
  };

  const handleEnd = async (contractId) => {
    if (!window.confirm('Kết thúc hợp đồng này? Phòng sẽ chuyển về "Trống".')) return;
    setError('');
    setSuccess('');
    try {
      await api.patch(`/contracts/${contractId}/end`);
      setSuccess('Đã kết thúc hợp đồng và trả phòng về trạng thái "Trống".');
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || 'Kết thúc hợp đồng thất bại');
    }
  };

  const detailRoom = selectedContract?.room || selectedContract?.roomId;
  const detailTenant = selectedContract?.tenant || selectedContract?.tenantId;
  const detailRent = selectedContract?.rent ?? selectedContract?.monthlyRent;
  const isDetailActive = selectedContract?.status === 'Hiệu lực';

  return (
    <div className="tv4-page">
      <h2>Quản lý hợp đồng</h2>
      {error && (
        <p className="tv4-alert tv4-error" role="alert">
          {error}
        </p>
      )}
      {success && (
        <p className="tv4-alert tv4-success" role="status">
          {success}
        </p>
      )}

      {id && (
        <section ref={detailRef} className="tv4-card" aria-label="Chi tiết hợp đồng">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '12px',
              flexWrap: 'wrap',
            }}
          >
            <h3 style={{ margin: 0 }}>Chi tiết hợp đồng</h3>
            <div style={actionGroupStyle}>
              {selectedContract && isDetailActive && (
                <button
                  type="button"
                  className="tv4-btn-danger"
                  onClick={() => handleEnd(selectedContract._id)}
                >
                  Kết thúc hợp đồng
                </button>
              )}
              <button
                type="button"
                style={secondaryBtnStyle}
                onClick={() => navigate('/landlord/contracts')}
              >
                Đóng chi tiết
              </button>
            </div>
          </div>

          {listLoading && <p style={{ marginTop: '12px' }}>Đang tải chi tiết hợp đồng...</p>}

          {!listLoading && !selectedContract && (
            <p style={{ marginTop: '12px' }} role="alert">
              Không tìm thấy hợp đồng với mã <strong>{id}</strong>.
            </p>
          )}

          {!listLoading && selectedContract && (
            <div style={detailGridStyle}>
              <div>
                <strong>Mã hợp đồng:</strong> {selectedContract._id}
              </div>
              <div>
                <strong>Phòng:</strong> Phòng {getRoomLabel(detailRoom)}
                {detailRoom?.houseId?.name ? ` (${detailRoom.houseId.name})` : ''}
              </div>
              <div>
                <strong>Người thuê:</strong>{' '}
                {detailTenant?.name || detailTenant?.fullName || 'Chưa rõ'}
                {detailTenant?.email ? ` (${detailTenant.email})` : ''}
                {detailTenant?.phone ? ` — ${detailTenant.phone}` : ''}
              </div>
              <div>
                <strong>Thời hạn:</strong> {fmtDate(selectedContract.startDate)} →{' '}
                {fmtDate(selectedContract.endDate)}
              </div>
              <div>
                <strong>Tiền thuê / tháng:</strong> {fmtMoney(detailRent)}
              </div>
              <div>
                <strong>Tiền cọc:</strong> {fmtMoney(selectedContract.deposit)}
              </div>
              <div>
                <strong>Trạng thái:</strong>{' '}
                <span className={`tv4-badge ${isDetailActive ? 'active' : 'ended'}`}>
                  {selectedContract.status}
                </span>
              </div>
            </div>
          )}
        </section>
      )}

      <form onSubmit={handleSubmit} className="tv4-card">
        <h3>Tạo hợp đồng mới</h3>

        <div className="tv4-form-grid">
          <div className="tv4-field">
            <label htmlFor="contract-roomId">Phòng trống *</label>
            <select
              id="contract-roomId"
              name="roomId"
              value={form.roomId}
              onChange={handleChange}
              required
            >
              <option value="">-- Chọn phòng trống ({options.rooms.length}) --</option>
              {options.rooms.map((r) => (
                <option key={r._id} value={r._id}>
                  Phòng {getRoomLabel(r)}
                  {r.houseId?.name ? ` (${r.houseId.name})` : ''} — {fmtMoney(r.price)} - {r.area}{' '}
                  m²
                </option>
              ))}
            </select>
          </div>

          <div className="tv4-field">
            <label htmlFor="contract-tenantId">Người thuê *</label>
            <select
              id="contract-tenantId"
              name="tenantId"
              value={form.tenantId}
              onChange={handleChange}
              required
            >
              <option value="">-- Chọn người thuê --</option>
              {options.tenants.map((t) => (
                <option key={t._id} value={t._id}>
                  {t.name || t.fullName} ({t.email})
                </option>
              ))}
            </select>
          </div>

          <div className="tv4-field">
            <label htmlFor="contract-startDate">Ngày bắt đầu *</label>
            <input
              id="contract-startDate"
              type="date"
              name="startDate"
              value={form.startDate}
              onChange={handleChange}
              required
            />
          </div>

          <div className="tv4-field">
            <label htmlFor="contract-endDate">Ngày kết thúc *</label>
            <input
              id="contract-endDate"
              type="date"
              name="endDate"
              value={form.endDate}
              onChange={handleChange}
              required
            />
          </div>

          <div className="tv4-field">
            <label htmlFor="contract-rent">Tiền thuê / tháng (VNĐ)</label>
            <input
              id="contract-rent"
              type="number"
              min="0"
              name="rent"
              placeholder="Tự điền theo giá phòng"
              value={form.rent}
              onChange={handleChange}
            />
          </div>

          <div className="tv4-field">
            <label htmlFor="contract-deposit">Tiền cọc (VNĐ)</label>
            <input
              id="contract-deposit"
              type="number"
              min="0"
              name="deposit"
              placeholder="VD: 2500000"
              value={form.deposit}
              onChange={handleChange}
            />
          </div>
        </div>

        <button type="submit" className="tv4-btn-primary" disabled={loading}>
          {loading ? 'Đang tạo...' : 'Tạo hợp đồng'}
        </button>
      </form>

      <div className="tv4-table-wrap">
        <table className="tv4-table">
          <thead>
            <tr>
              <th>Phòng</th>
              <th>Người thuê</th>
              <th>Thời hạn</th>
              <th>Tiền thuê</th>
              <th>Trạng thái</th>
              <th>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {contracts.map((c) => {
              const roomObj = c.room || c.roomId;
              const tenantObj = c.tenant || c.tenantId;
              const rentAmount = c.rent ?? c.monthlyRent;
              const isActive = c.status === 'Hiệu lực';
              const isSelected = String(c._id) === String(id);

              return (
                <tr
                  key={c._id}
                  style={
                    isSelected ? { background: 'rgba(59, 130, 246, 0.12)' } : undefined
                  }
                >
                  <td>Phòng {getRoomLabel(roomObj)}</td>
                  <td>{tenantObj?.name || tenantObj?.fullName || 'Chưa rõ'}</td>
                  <td>
                    {fmtDate(c.startDate)} → {fmtDate(c.endDate)}
                  </td>
                  <td>{fmtMoney(rentAmount)}</td>
                  <td>
                    <span className={`tv4-badge ${isActive ? 'active' : 'ended'}`}>
                      {c.status}
                    </span>
                  </td>
                  <td>
                    <div style={actionGroupStyle}>
                      <button
                        type="button"
                        style={secondaryBtnStyle}
                        onClick={() => navigate(`/landlord/contracts/${c._id}`)}
                      >
                        Chi tiết
                      </button>
                      {isActive && (
                        <button
                          type="button"
                          className="tv4-btn-danger"
                          onClick={() => handleEnd(c._id)}
                        >
                          Kết thúc
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
            {!listLoading && contracts.length === 0 && (
              <tr>
                <td colSpan="6" style={{ textAlign: 'center', opacity: 0.7 }}>
                  Chưa có hợp đồng nào
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default ContractsPage;