import { useState, useEffect, useCallback } from 'react';
import { member6Api } from '../../services/member6Api';
import MaintenanceCard from '../../components/maintenance/MaintenanceCard';
import '../../styles/member6.css';

const LandlordMaintenancePage = () => {
  const [requests, setRequests] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState('');
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput);
      setPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const fetchRequests = useCallback(async () => {
    setLoading(true);
    try {
      const res = await member6Api.getLandlordMaintenances({
        status: statusFilter,
        search: debouncedSearch,
        page,
        limit: 6,
      });
      setRequests(res.data || []);
      setPagination(res.pagination || { total: 0, totalPages: 1 });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  }, [statusFilter, debouncedSearch, page]);

  useEffect(() => {
    fetchRequests();
  }, [fetchRequests]);

  const handleStatusChange = async (id, nextStatus) => {
    setUpdatingId(id);
    setFeedback({ type: '', text: '' });
    try {
      const res = await member6Api.updateMaintenanceStatus(id, nextStatus);
      setRequests((prev) =>
        prev.map((item) => (item._id === id ? res.data : item))
      );
      setFeedback({
        type: 'success',
        text: `Đã chuyển trạng thái yêu cầu sang "${nextStatus}"`,
      });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setUpdatingId('');
    }
  };

  return (
    <main className="m6-container">
      <header className="m6-page-header">
        <h1>Quản lý yêu cầu sửa chữa</h1>
        <p>Tiếp nhận sự cố từ người thuê và cập nhật tiến độ xử lý</p>
      </header>

      {feedback.text && (
        <div className={`m6-alert m6-alert-${feedback.type}`} role="alert">
          {feedback.text}
        </div>
      )}

      <section className="m6-card m6-filter-bar">
        <div className="m6-filter-group">
          <label htmlFor="search-maint">Tìm kiếm sự cố</label>
          <input
            id="search-maint"
            type="text"
            placeholder="Nhập tiêu đề hoặc mô tả..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
        </div>

        <div className="m6-filter-group">
          <label htmlFor="filter-status">Lọc trạng thái</label>
          <select
            id="filter-status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">Tất cả ({pagination.total})</option>
            <option value="Mới">Mới</option>
            <option value="Đang xử lý">Đang xử lý</option>
            <option value="Xong">Xong</option>
          </select>
        </div>
      </section>

      {loading ? (
        <p className="m6-empty-state">Đang tải danh sách sự cố...</p>
      ) : requests.length === 0 ? (
        <p className="m6-empty-state">Không tìm thấy yêu cầu sửa chữa nào phù hợp.</p>
      ) : (
        <>
          <section className="m6-maint-grid">
            {requests.map((item) => (
              <MaintenanceCard
                key={item._id}
                request={item}
                isLandlord
                onStatusChange={handleStatusChange}
                isUpdating={updatingId === item._id}
              />
            ))}
          </section>

          {pagination.totalPages > 1 && (
            <nav className="m6-pagination" aria-label="Phân trang sự cố">
              <button
                type="button"
                className="m6-btn m6-btn-outline"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                ← Trang trước
              </button>
              <span>
                Trang {page} / {pagination.totalPages}
              </span>
              <button
                type="button"
                className="m6-btn m6-btn-outline"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Trang sau →
              </button>
            </nav>
          )}
        </>
      )}
    </main>
  );
};

export default LandlordMaintenancePage;
