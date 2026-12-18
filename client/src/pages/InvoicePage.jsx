import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import axiosClient from '../api/axiosClient';
import BulkMeterForm from '../components/invoices/BulkMeterForm';
import InvoiceTable from '../components/invoices/InvoiceTable';
import InvoiceDetailModal from '../components/invoices/InvoiceDetailModal';
import './InvoicePage.css';

const getStoredAuth = () => {
  try {
    const raw =
      localStorage.getItem('userInfo') ||
      localStorage.getItem('user') ||
      'null';
    const parsed = JSON.parse(raw);
    const userObj = parsed?.user || parsed || null;
    const token =
      parsed?.token ||
      parsed?.accessToken ||
      parsed?.data?.token ||
      localStorage.getItem('token') ||
      '';
    return { userObj, token };
  } catch {
    return { userObj: null, token: localStorage.getItem('token') || '' };
  }
};

const isEmpty = (v) => v === '' || v === null || v === undefined;

const validateRow = (v, isSubmitting = false) => {
  const errs = [];
  const hasNewE = !isEmpty(v.newElectric);
  const hasNewW = !isEmpty(v.newWater);

  if (isSubmitting || hasNewE) {
    if (
      isEmpty(v.oldElectric) ||
      !hasNewE ||
      Number(v.oldElectric) < 0 ||
      Number(v.newElectric) < 0 ||
      Number(v.newElectric) < Number(v.oldElectric)
    ) {
      errs.push('Điện mới phải >= điện cũ và >= 0.');
    }
  }

  if (isSubmitting || hasNewW) {
    if (
      isEmpty(v.oldWater) ||
      !hasNewW ||
      Number(v.oldWater) < 0 ||
      Number(v.newWater) < 0 ||
      Number(v.newWater) < Number(v.oldWater)
    ) {
      errs.push('Nước mới phải >= nước cũ và >= 0.');
    }
  }

  const occ = isEmpty(v.occupants) ? 1 : Number(v.occupants);
  if (!Number.isInteger(occ) || occ < 0) {
    errs.push('Số người ở phải là số nguyên >= 0.');
  }

  return errs;
};

const InvoicePage = () => {
  const { user } = useAuth();
  const { userObj: storedUser, token: storedToken } = getStoredAuth();

  const currentUser = user?.user || user || storedUser || {};
  const token = user?.token || user?.accessToken || storedToken || '';
  const isLandlord = currentUser.role === 'landlord';

  const [month, setMonth] = useState(new Date().getMonth() + 1);
  const [year, setYear] = useState(new Date().getFullYear());
  const [tab, setTab] = useState('bulk');

  const [rows, setRows] = useState([]);
  const [values, setValues] = useState({});
  const [errors, setErrors] = useState({});
  const [invoices, setInvoices] = useState([]);
  const [detail, setDetail] = useState(null);
  const [notice, setNotice] = useState('');

  const activeTab = isLandlord ? tab : 'list';

  const getAuthConfig = useCallback(
    () => (token ? { headers: { Authorization: `Bearer ${token}` } } : {}),
    [token]
  );

  const loadData = useCallback(async () => {
    if (!token) {
      setNotice('Chưa tìm thấy phiên đăng nhập. Vui lòng bấm Đăng xuất và đăng nhập lại.');
      return;
    }

    setNotice('');
    try {
      const url =
        activeTab === 'bulk'
          ? `/invoices/prepare?month=${month}&year=${year}`
          : `/invoices?month=${month}&year=${year}`;

      const res = await axiosClient.get(url, getAuthConfig());
      const data = res.data?.data || [];

      if (activeTab === 'bulk') {
        setRows(data);
        const init = {};
        data.forEach((r) => {
          init[r.roomId] = {
            oldElectric: r.oldElectric,
            newElectric: '',
            oldWater: r.oldWater,
            newWater: '',
            occupants: r.occupants ?? 1,
          };
        });
        setValues(init);
        setErrors({});
      } else {
        setInvoices(data);
      }
    } catch (err) {
      if (err.response?.status === 401) {
        setNotice(
          err.response?.data?.message ||
            'Phiên đăng nhập không hợp lệ hoặc đã hết hạn (401). Vui lòng bấm Đăng xuất và đăng nhập lại.'
        );
      } else {
        setNotice(err.response?.data?.message || 'Không kết nối được máy chủ.');
      }
    }
  }, [token, activeTab, month, year, getAuthConfig]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleInputChange = (roomId, field, val) => {
    const updated = { ...values[roomId], [field]: val };
    setValues((prev) => ({ ...prev, [roomId]: updated }));

    const errs = validateRow(updated, false);
    setErrors((prev) => ({ ...prev, [roomId]: errs.join(' ') }));
  };

  const handleBulkSubmit = async (e) => {
    e.preventDefault();
    const clientErrs = {};
    const records = [];

    rows
      .filter((r) => !r.alreadyBilled)
      .forEach((r) => {
        const v = values[r.roomId] || {};
        if (isEmpty(v.newElectric) && isEmpty(v.newWater)) return;

        const errs = validateRow(v, true);
        if (errs.length) {
          clientErrs[r.roomId] = errs.join(' ');
        } else {
          records.push({
            roomId: r.roomId,
            oldElectric: Number(v.oldElectric),
            newElectric: Number(v.newElectric),
            oldWater: Number(v.oldWater),
            newWater: Number(v.newWater),
            occupants: isEmpty(v.occupants) ? 1 : Number(v.occupants),
          });
        }
      });

    if (Object.keys(clientErrs).length) return setErrors(clientErrs);
    if (!records.length) return setNotice('Bạn chưa nhập số mới cho phòng nào.');

    try {
      const res = await axiosClient.post(
        '/invoices/bulk',
        { month, year, records },
        getAuthConfig()
      );
      setNotice(res.data?.message || 'Đã xuất hóa đơn thành công.');
      loadData();
    } catch (err) {
      const data = err.response?.data;
      if (data?.rowErrors) setErrors(data.rowErrors);
      setNotice(data?.message || 'Có lỗi xảy ra khi xuất hóa đơn.');
    }
  };

  const handleViewDetail = async (id) => {
    try {
      const res = await axiosClient.get(`/invoices/${id}`, getAuthConfig());
      setDetail(res.data?.data);
    } catch (err) {
      setNotice(err.response?.data?.message || 'Không thể xem chi tiết hóa đơn.');
    }
  };

  const handleMarkPaid = async (id) => {
    try {
      await axiosClient.patch(`/invoices/${id}/pay`, {}, getAuthConfig());
      setInvoices((prev) =>
        prev.map((inv) => (inv._id === id ? { ...inv, isPaid: true } : inv))
      );
      setDetail((prev) => (prev && prev._id === id ? { ...prev, isPaid: true } : prev));
    } catch (err) {
      setNotice(err.response?.data?.message || 'Không thể cập nhật trạng thái thanh toán.');
    }
  };

  return (
    <main className="inv-wrap">
      <header className="inv-flex-between">
        <h2>{isLandlord ? 'Chốt Điện Nước & Hóa Đơn' : 'Hóa Đơn Của Tôi'}</h2>
        <div className="inv-actions">
          <label>
            Tháng:{' '}
            <select value={month} onChange={(e) => setMonth(Number(e.target.value))}>
              {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </label>
          <label>
            Năm:{' '}
            <select value={year} onChange={(e) => setYear(Number(e.target.value))}>
              {[2025, 2026, 2027].map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </label>
        </div>
      </header>

      {isLandlord && (
        <div className="inv-tabs">
          <button
            type="button"
            className={`inv-btn ${activeTab === 'bulk' ? 'inv-btn-primary' : ''}`}
            onClick={() => setTab('bulk')}
          >
            Nhập chỉ số
          </button>
          <button
            type="button"
            className={`inv-btn ${activeTab === 'list' ? 'inv-btn-primary' : ''}`}
            onClick={() => setTab('list')}
          >
            Danh sách hóa đơn
          </button>
        </div>
      )}

      {notice && <p className="inv-notice">{notice}</p>}

      {activeTab === 'bulk' ? (
        <BulkMeterForm
          rows={rows}
          values={values}
          errors={errors}
          onChange={handleInputChange}
          onSubmit={handleBulkSubmit}
        />
      ) : (
        <section className="inv-card">
          <InvoiceTable
            invoices={invoices}
            isLandlord={isLandlord}
            onViewDetail={handleViewDetail}
            onMarkPaid={handleMarkPaid}
          />
        </section>
      )}

      <InvoiceDetailModal invoice={detail} onClose={() => setDetail(null)} />
    </main>
  );
};

export default InvoicePage;