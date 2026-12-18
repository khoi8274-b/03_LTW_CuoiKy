import { useState, useEffect, useMemo } from 'react';
import { member6Api } from '../../services/member6Api';
import StatCard from '../../components/dashboard/StatCard';
import RevenueChart from '../../components/dashboard/RevenueChart';
import UnpaidRoomsTable from '../../components/dashboard/UnpaidRoomsTable';
import '../../styles/member6.css';

const formatVND = (amount) =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount || 0);

const DashboardPage = () => {
  const currentYear = new Date().getFullYear();
  const [selectedYear, setSelectedYear] = useState(currentYear);
  const [dashboardData, setDashboardData] = useState(null);
  const [debtSearch, setDebtSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let isMounted = true;
    const fetchDashboard = async () => {
      setLoading(true);
      setError('');
      try {
        const data = await member6Api.getDashboard(selectedYear);
        if (isMounted) setDashboardData(data);
      } catch (err) {
        if (isMounted) setError(err.message);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchDashboard();
    return () => {
      isMounted = false;
    };
  }, [selectedYear]);

  const computedMetrics = useMemo(() => {
    if (!dashboardData) {
      return {
        totalYearRevenue: 0,
        totalDebt: 0,
        occupancyRate: 0,
        bestMonth: null,
      };
    }

    const { monthlyRevenue = [], unpaidRooms = [], roomSummary = {} } = dashboardData;

    const totalYearRevenue = monthlyRevenue.reduce((sum, item) => sum + item.revenue, 0);
    const totalDebt = unpaidRooms.reduce((sum, room) => sum + room.totalDebt, 0);

    const occupancyRate = roomSummary.totalRooms
      ? Math.round((roomSummary.rentedRooms / roomSummary.totalRooms) * 100)
      : 0;

    const bestMonth = monthlyRevenue.reduce(
      (best, cur) => (cur.revenue > (best?.revenue || 0) ? cur : best),
      null
    );

    return { totalYearRevenue, totalDebt, occupancyRate, bestMonth };
  }, [dashboardData]);

  const filteredUnpaidRooms = useMemo(() => {
    const rooms = dashboardData?.unpaidRooms || [];
    const keyword = debtSearch.trim().toLowerCase();
    if (!keyword) return rooms;

    return rooms.filter(
      (item) =>
        item.roomNumber?.toLowerCase().includes(keyword) ||
        item.houseName?.toLowerCase().includes(keyword) ||
        item.tenantName?.toLowerCase().includes(keyword)
    );
  }, [dashboardData, debtSearch]);

  const yearOptions = [currentYear - 2, currentYear - 1, currentYear, currentYear + 1];

  return (
    <main className="m6-container">
      <header className="m6-page-header m6-dashboard-header">
        <div>
          <h1>Dashboard Quản lý Nhà trọ</h1>
          <p>Tổng quan tình trạng phòng, doanh thu theo tháng và công nợ</p>
        </div>

        <div className="m6-year-picker">
          <label htmlFor="dashboard-year">Năm thống kê:</label>
          <select
            id="dashboard-year"
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
          >
            {yearOptions.map((y) => (
              <option key={y} value={y}>
                Năm {y}
              </option>
            ))}
          </select>
        </div>
      </header>

      {error && (
        <div className="m6-alert m6-alert-error" role="alert">
          {error}
        </div>
      )}

      {loading || !dashboardData ? (
        <p className="m6-empty-state">Đang tổng hợp số liệu thống kê...</p>
      ) : (
        <>
          <section className="m6-stats-grid" aria-label="Thống kê nhanh">
            <StatCard
              title="Phòng trống"
              value={`${dashboardData.roomSummary.availableRooms} / ${dashboardData.roomSummary.totalRooms}`}
              subtitle={`Tỷ lệ lấp đầy: ${computedMetrics.occupancyRate}% • Đang sửa: ${dashboardData.roomSummary.maintenanceRooms}`}
              variant="info"
            />
            <StatCard
              title={`Doanh thu năm ${selectedYear}`}
              value={formatVND(computedMetrics.totalYearRevenue)}
              subtitle={
                computedMetrics.bestMonth && computedMetrics.bestMonth.revenue > 0
                  ? `Cao nhất: Tháng ${computedMetrics.bestMonth.month} (${formatVND(
                      computedMetrics.bestMonth.revenue
                    )})`
                  : 'Chưa phát sinh doanh thu'
              }
              variant="success"
            />
            <StatCard
              title="Phòng đang nợ tiền"
              value={`${dashboardData.unpaidRooms.length} phòng`}
              subtitle={`Tổng công nợ: ${formatVND(computedMetrics.totalDebt)}`}
              variant="danger"
            />
            <StatCard
              title="Yêu cầu sửa chữa chờ xử lý"
              value={
                dashboardData.maintenanceSummary.newCount +
                dashboardData.maintenanceSummary.inProgressCount
              }
              subtitle={`Mới: ${dashboardData.maintenanceSummary.newCount} • Đang xử lý: ${dashboardData.maintenanceSummary.inProgressCount} • Xong: ${dashboardData.maintenanceSummary.doneCount}`}
              variant="warning"
            />
          </section>

          <RevenueChart
            monthlyRevenue={dashboardData.monthlyRevenue}
            year={selectedYear}
          />

          <div className="m6-debt-search-bar">
            <label htmlFor="debt-search">Tìm phòng nợ tiền:</label>
            <input
              id="debt-search"
              type="text"
              placeholder="Nhập số phòng, tên dãy trọ hoặc tên người thuê..."
              value={debtSearch}
              onChange={(e) => setDebtSearch(e.target.value)}
            />
          </div>

          <UnpaidRoomsTable unpaidRooms={filteredUnpaidRooms} />
        </>
      )}
    </main>
  );
};

export default DashboardPage;
