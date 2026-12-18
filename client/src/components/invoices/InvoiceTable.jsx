import React from 'react';

const formatVND = (n) => Number(n || 0).toLocaleString('vi-VN') + ' đ';

const InvoiceTable = ({ invoices, isLandlord, onViewDetail, onMarkPaid }) => {
  if (!invoices.length) {
    return <p className="inv-empty">Chưa có hóa đơn nào trong kỳ này.</p>;
  }

  return (
    <div className="inv-table-wrap">
      <table className="inv-table">
        <thead>
          <tr>
            <th>Kỳ</th>
            <th>Phòng</th>
            {isLandlord && <th>Người thuê</th>}
            <th>Điện / Nước dùng</th>
            <th className="inv-num">Tổng tiền</th>
            <th>Trạng thái</th>
            <th>Hành động</th>
          </tr>
        </thead>
        <tbody>
          {invoices.map((inv) => {
            const eUsed =
              inv.electricUsage ??
              Math.max(0, Number(inv.newElectric || 0) - Number(inv.oldElectric || 0));
            const wUsed =
              inv.waterUsage ??
              Math.max(0, Number(inv.newWater || 0) - Number(inv.oldWater || 0));
            const isTiered = inv.electricPricingMode === 'tiered';
            const roomName = inv.roomId?.roomNumber || inv.roomId?.name || 'Phòng';
            const tenantName =
              inv.contractId?.tenantId?.name ||
              inv.contractId?.tenantId?.fullName ||
              inv.contractId?.tenant?.name ||
              inv.contractId?.tenant?.fullName ||
              'Khách thuê';
            const serviceCount = Array.isArray(inv.serviceItems)
              ? inv.serviceItems.length
              : 0;

            return (
              <tr key={inv._id}>
                <td>
                  {inv.month}/{inv.year}
                </td>
                <td>
                  <strong>{roomName}</strong>
                  {inv.roomId?.houseId?.name && (
                    <div className="inv-room-sub">{inv.roomId.houseId.name}</div>
                  )}
                </td>
                {isLandlord && <td>{tenantName}</td>}
                <td>
                  <div className="inv-usage-line">
                    <span>
                      Điện: <strong>{eUsed} kWh</strong>
                      {isTiered && <span className="inv-tier-tag">bậc thang</span>}
                    </span>
                    <span className="inv-muted">•</span>
                    <span>
                      Nước: <strong>{wUsed} m³</strong>
                    </span>
                  </div>
                  {isTiered && (
                    <div className="inv-room-sub">
                      {inv.occupants ?? 1} người ở
                      {serviceCount > 0 ? ` • ${serviceCount} dịch vụ` : ' • Không DV'}
                    </div>
                  )}
                </td>
                <td className="inv-num">
                  <strong>{formatVND(inv.totalAmount)}</strong>
                </td>
                <td>
                  <span className={`inv-badge ${inv.isPaid ? 'paid' : 'unpaid'}`}>
                    {inv.isPaid ? 'Đã thu tiền' : 'Chưa thanh toán'}
                  </span>
                </td>
                <td>
                  <div className="inv-actions">
                    <button
                      type="button"
                      className="inv-btn"
                      onClick={() => onViewDetail(inv._id)}
                    >
                      Chi tiết
                    </button>
                    {isLandlord && !inv.isPaid && (
                      <button
                        type="button"
                        className="inv-btn inv-btn-success"
                        onClick={() => onMarkPaid(inv._id)}
                      >
                        Đã thu tiền
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};

export default InvoiceTable;