const formatVND = (amount) =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount || 0);

const UnpaidRoomsTable = ({ unpaidRooms = [] }) => {
  return (
    <section className="m6-card">
      <h2 className="m6-section-title">
        Danh sách phòng đang nợ tiền ({unpaidRooms.length} phòng)
      </h2>

      {unpaidRooms.length === 0 ? (
        <p className="m6-empty-state">Tuyệt vời! Hiện không có phòng nào nợ tiền hóa đơn.</p>
      ) : (
        <div className="m6-table-responsive">
          <table className="m6-table">
            <thead>
              <tr>
                <th>Phòng</th>
                <th>Dãy trọ</th>
                <th>Người thuê</th>
                <th>Số tháng nợ</th>
                <th>Các kỳ chưa đóng</th>
                <th>Tổng nợ</th>
              </tr>
            </thead>
            <tbody>
              {unpaidRooms.map((item) => (
                <tr key={item._id}>
                  <td><strong>{item.roomNumber}</strong></td>
                  <td>{item.houseName || '—'}</td>
                  <td>
                    <div>{item.tenantName || 'Chưa rõ'}</div>
                    {item.tenantPhone && (
                      <small className="m6-text-muted">{item.tenantPhone}</small>
                    )}
                  </td>
                  <td>
                    <span className="m6-badge m6-badge-danger">{item.unpaidCount} kỳ</span>
                  </td>
                  <td>
                    {item.unpaidMonths
                      .map((m) => `T${m.month}/${m.year}`)
                      .join(', ')}
                  </td>
                  <td className="m6-debt-amount">{formatVND(item.totalDebt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};

export default UnpaidRoomsTable;
