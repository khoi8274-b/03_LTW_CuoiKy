import { useState, useEffect, useCallback } from 'react';
import { member6Api } from '../../services/member6Api';
import axiosClient from '../../api/axiosClient';
import MaintenanceForm from '../../components/maintenance/MaintenanceForm';
import MaintenanceCard from '../../components/maintenance/MaintenanceCard';
import '../../styles/member6.css';

const apiPrefix = axiosClient.defaults?.baseURL?.endsWith('/api') ? '' : '/api';

const TenantMaintenancePage = () => {
  const [requests, setRequests] = useState([]);
  const [myRooms, setMyRooms] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  // Lấy danh sách các phòng người thuê đang có hợp đồng hiệu lực (từ TV4)
  useEffect(() => {
    const fetchMyRooms = async () => {
      try {
        const res = await axiosClient.get(`${apiPrefix}/contracts/my`);
        const contracts = Array.isArray(res.data) ? res.data : res.data?.data || [];
        const activeRooms = contracts
          .filter((c) => ['Hiệu lực', 'active'].includes(c.status) || c.isActive)
          .map((c) => c.room || c.roomId)
          .filter(Boolean);

        // Loại bỏ trùng lặp phòng nếu có
        const uniqueRooms = Array.from(
          new Map(activeRooms.map((r) => [r._id, r])).values()
        );
        setMyRooms(uniqueRooms);
      } catch (err) {
        console.error('Không tải được danh sách phòng đang thuê:', err);
      }
    };

    fetchMyRooms();
  }, []);

  const fetchMyRequests = useCallback(async () => {
    setLoading(true);
    try {
      const res = await member6Api.getMyMaintenances(statusFilter);
      setRequests(res.data || []);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    fetchMyRequests();
  }, [fetchMyRequests]);

  const handleCreateRequest = async (formData) => {
    setSubmitting(true);
    setFeedback({ type: '', text: '' });
    try {
      const res = await member6Api.createMaintenance(formData);
      setRequests((prev) => [res.data, ...prev]);
      setFeedback({ type: 'success', text: 'Đã gửi yêu cầu sửa chữa tới chủ trọ!' });
      return true;
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="m6-container">
      <header className="m6-page-header">
        <h1>Yêu cầu sửa chữa phòng</h1>
        <p>Báo hỏng thiết bị kèm hình ảnh và theo dõi tiến độ xử lý từ chủ trọ</p>
      </header>

      {feedback.text && (
        <div className={`m6-alert m6-alert-${feedback.type}`} role="alert">
          {feedback.text}
        </div>
      )}

      <div className="m6-tenant-layout">
        <section>
          <MaintenanceForm
            rooms={myRooms}
            onSubmit={handleCreateRequest}
            isSubmitting={submitting}
          />
        </section>

        <section>
          <div className="m6-list-toolbar">
            <h2 className="m6-section-title">Lịch sử yêu cầu ({requests.length})</h2>
            <select
              aria-label="Lọc theo trạng thái"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">Tất cả trạng thái</option>
              <option value="Mới">Mới</option>
              <option value="Đang xử lý">Đang xử lý</option>
              <option value="Xong">Xong</option>
            </select>
          </div>

          {loading ? (
            <p className="m6-empty-state">Đang tải danh sách yêu cầu...</p>
          ) : requests.length === 0 ? (
            <p className="m6-empty-state">Bạn chưa có yêu cầu sửa chữa nào.</p>
          ) : (
            <div className="m6-maint-list">
              {requests.map((item) => (
                <MaintenanceCard key={item._id} request={item} />
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
};

export default TenantMaintenancePage;