import { useState, useEffect } from 'react';
import axiosClient from '../api/axiosClient';
import './LandlordContacts.css';

const LandlordContacts = () => {
  const [contacts, setContacts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const fetchContacts = async () => {
      try {
        setError('');
        const res = await axiosClient.get('/contacts');
        if (active) setContacts(res.data?.data || []);
      } catch (err) {
        if (active) {
          setError(err.response?.data?.message || 'Không tải được danh sách liên hệ.');
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    fetchContacts();
    return () => {
      active = false;
    };
  }, []);

  const handleStatusChange = async (id, newStatus) => {
    setError('');
    try {
      const res = await axiosClient.patch(`/contacts/${id}`, { status: newStatus });
      if (res.data?.data) {
        setContacts((prev) => prev.map((c) => (c._id === id ? res.data.data : c)));
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Không cập nhật được trạng thái liên hệ.');
    }
  };

  return (
    <section className="lc-page">
      <div className="lc-header">
        <h2>Danh Sách Khách Liên Hệ</h2>
        <p>Quản lý yêu cầu hỏi thuê phòng từ khách vãng lai</p>
      </div>

      {error && (
        <p style={{ color: '#f87171', marginBottom: '12px' }} role="alert">
          {error}
        </p>
      )}

      {loading ? (
        <p>Đang tải danh sách liên hệ...</p>
      ) : (
        <div className="lc-table-wrap">
          <table className="lc-table">
            <thead>
              <tr>
                <th>Họ tên khách</th>
                <th>Số điện thoại</th>
                <th>Phòng quan tâm</th>
                <th>Lời nhắn</th>
                <th>Trạng thái xử lý</th>
              </tr>
            </thead>
            <tbody>
              {contacts.length === 0 ? (
                <tr>
                  <td colSpan="5" className="lc-empty">
                    Chưa có khách nào gửi liên hệ.
                  </td>
                </tr>
              ) : (
                contacts.map((item) => (
                  <tr key={item._id}>
                    <td>
                      <strong>{item.fullName}</strong>
                    </td>
                    <td>{item.phone}</td>
                    <td>
                      <span className="lc-room-badge">
                        {item.roomId?.roomNumber || item.roomId?.name || 'Phòng'}
                      </span>
                    </td>
                    <td>{item.message}</td>
                    <td>
                      <select
                        aria-label={`Trạng thái liên hệ của ${item.fullName}`}
                        className={`lc-select status-${item.status}`}
                        value={item.status || 'pending'}
                        onChange={(e) => handleStatusChange(item._id, e.target.value)}
                      >
                        <option value="pending">Chờ liên hệ</option>
                        <option value="contacted">Đã liên hệ</option>
                      </select>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};

export default LandlordContacts;
