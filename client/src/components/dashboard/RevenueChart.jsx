const formatVND = (amount) =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount || 0);

const formatShortMoney = (amount) => {
  if (!amount) return '0đ';
  if (amount >= 1_000_000) {
    const val = amount / 1_000_000;
    return `${Number.isInteger(val) ? val : val.toFixed(2).replace(/\.?0+$/, '')}tr`;
  }
  if (amount >= 1_000) {
    return `${Math.round(amount / 1_000)}k`;
  }
  return `${Math.round(amount)}đ`;
};

const calcYAxisMax = (rawMax) => {
  if (rawMax <= 0) return 4_000_000;
  const targetStep = rawMax / 4;
  const magnitude = 10 ** Math.floor(Math.log10(targetStep));
  const normalized = targetStep / magnitude;
  let niceFactor = 1;
  if (normalized > 5) niceFactor = 10;
  else if (normalized > 2.5) niceFactor = 5;
  else if (normalized > 2) niceFactor = 2.5;
  else if (normalized > 1) niceFactor = 2;
  return niceFactor * magnitude * 4;
};

const RevenueChart = ({ monthlyRevenue = [], year }) => {
  const rawMax = Math.max(0, ...monthlyRevenue.map((item) => item.revenue || 0));
  const scaleMax = calcYAxisMax(rawMax);
  const ticks = [1, 0.75, 0.5, 0.25, 0].map((ratio) => scaleMax * ratio);

  return (
    <section className="m6-card">
      <div className="m6-chart-header">
        <h2 className="m6-section-title">Biểu đồ doanh thu 12 tháng năm {year}</h2>
        <span className="m6-chart-unit">Đơn vị: VNĐ (Hóa đơn đã thanh toán)</span>
      </div>

      <div className="m6-chart-body" role="img" aria-label={`Biểu đồ doanh thu năm ${year}`}>
        <div className="m6-y-axis" aria-hidden="true">
          {ticks.map((tick) => (
            <span key={tick}>{formatShortMoney(tick)}</span>
          ))}
        </div>

        <div className="m6-chart-plot">
          <div className="m6-grid-lines" aria-hidden="true">
            {ticks.map((tick) => (
              <div
                key={tick}
                className={`m6-grid-line ${tick === 0 ? 'm6-grid-base' : ''}`}
              />
            ))}
          </div>

          <div className="m6-bars-area">
            {monthlyRevenue.map(({ month, revenue = 0, paidInvoicesCount = 0 }) => {
              const heightPercent =
                revenue > 0 ? Math.max((revenue / scaleMax) * 100, 3) : 0;

              return (
                <div key={month} className="m6-bar-col">
                  <div className="m6-bar-track">
                    <div
                      className="m6-bar-fill"
                      style={{ height: `${heightPercent}%` }}
                      title={`Tháng ${month}/${year}: ${formatVND(revenue)} (${paidInvoicesCount} hóa đơn)`}
                    >
                      {revenue > 0 && (
                        <span className="m6-bar-tooltip">{formatShortMoney(revenue)}</span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div aria-hidden="true" />

        <div className="m6-x-labels">
          {monthlyRevenue.map(({ month }) => (
            <span key={month} className="m6-bar-label">
              T{month}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
};

export default RevenueChart;