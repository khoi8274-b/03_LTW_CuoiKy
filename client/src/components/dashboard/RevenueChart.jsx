import { useMemo, useState } from 'react';
import { IconTrendingUp } from '../common/Icons';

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
  const [hoveredIdx, setHoveredIdx] = useState(null);

  const normalizedData = useMemo(() => {
    return Array.from({ length: 12 }, (_, idx) => {
      const m = idx + 1;
      const found = monthlyRevenue.find((item) => Number(item.month) === m);
      return {
        month: m,
        revenue: Number(found?.revenue || 0),
        paidInvoicesCount: Number(found?.paidInvoicesCount || 0),
      };
    });
  }, [monthlyRevenue]);

  const rawMax = Math.max(0, ...normalizedData.map((item) => item.revenue));
  const scaleMax = calcYAxisMax(rawMax);
  const ticks = [1, 0.75, 0.5, 0.25, 0].map((ratio) => scaleMax * ratio);

  // SVG plot dimensions (viewBox coordinates)
  const W = 780;
  const H = 260;
  const padLeft = 64;
  const padRight = 24;
  const padTop = 28;
  const padBottom = 38;
  const plotW = W - padLeft - padRight;
  const plotH = H - padTop - padBottom;

  const getX = (idx) => padLeft + 18 + (idx / 11) * (plotW - 28);
  const getY = (val) => padTop + plotH - (val / scaleMax) * plotH;

  const points = normalizedData.map((item, idx) => ({
    ...item,
    idx,
    x: getX(idx),
    y: getY(item.revenue),
  }));

  const linePath = points
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');

  const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(
    padTop + plotH
  ).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`;

  const totalRevenue = normalizedData.reduce((sum, item) => sum + item.revenue, 0);
  const activeMonths = normalizedData.filter((item) => item.revenue > 0).length;
  const avgActive = activeMonths > 0 ? totalRevenue / activeMonths : 0;

  const hoveredPoint = hoveredIdx !== null ? points[hoveredIdx] : null;

  return (
    <section className="m6-card m6-line-chart-card">
      <div className="m6-chart-header">
        <div className="m6-chart-title-group">
          <span className="m6-chart-icon-tile">
            <IconTrendingUp size={18} />
          </span>
          <div>
            <h2 className="m6-section-title">Biểu đồ doanh thu theo từng kỳ — Năm {year}</h2>
            <p className="m6-chart-subtitle">
              Trục ngang: Tháng (T1–T12) • Trục dọc: Số tiền (hóa đơn đã thanh toán)
            </p>
          </div>
        </div>
        <div className="m6-chart-summary-pills">
          <span className="m6-chart-pill">
            Số kỳ có thu: <strong>{activeMonths}/12</strong>
          </span>
          <span className="m6-chart-pill">
            TB/kỳ: <strong>{formatShortMoney(avgActive)}</strong>
          </span>
        </div>
      </div>

      <div
        className="m6-svg-chart-wrap"
        role="img"
        aria-label={`Biểu đồ đường doanh thu theo từng kỳ năm ${year}`}
        onMouseLeave={() => setHoveredIdx(null)}
      >
        <svg viewBox={`0 0 ${W} ${H}`} className="m6-svg-chart" preserveAspectRatio="xMidYMid meet">
          <defs>
            <linearGradient id={`rentoAreaGrad-${year}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--accent-color, #0f766e)" stopOpacity="0.26" />
              <stop offset="100%" stopColor="var(--accent-color, #0f766e)" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {/* Horizontal Y-axis gridlines & labels */}
          {ticks.map((tick) => {
            const y = getY(tick);
            const isBase = tick === 0;
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={W - padRight}
                  y2={y}
                  className={isBase ? 'm6-svg-axis-line' : 'm6-svg-grid-line'}
                />
                <text x={padLeft - 10} y={y + 4} textAnchor="end" className="m6-svg-y-label">
                  {formatShortMoney(tick)}
                </text>
              </g>
            );
          })}

          {/* Vertical axis line */}
          <line
            x1={padLeft}
            y1={padTop}
            x2={padLeft}
            y2={padTop + plotH}
            className="m6-svg-axis-line"
          />

          {/* Area under line */}
          <path d={areaPath} fill={`url(#rentoAreaGrad-${year})`} />

          {/* Hover vertical guideline */}
          {hoveredPoint && (
            <line
              x1={hoveredPoint.x}
              y1={padTop}
              x2={hoveredPoint.x}
              y2={padTop + plotH}
              className="m6-svg-hover-line"
            />
          )}

          {/* Main revenue line */}
          <path
            d={linePath}
            fill="none"
            stroke="var(--accent-color, #0f766e)"
            strokeWidth="3"
            strokeLinejoin="round"
            strokeLinecap="round"
          />

          {/* Data points & X-axis labels */}
          {points.map((pt) => {
            const isHovered = hoveredIdx === pt.idx;
            const prevSame =
              pt.idx > 0 &&
              pt.revenue > 0 &&
              Math.abs(points[pt.idx - 1].revenue - pt.revenue) < scaleMax * 0.03;
            const showValueLabel = pt.revenue > 0 && (isHovered || !prevSame || pt.idx === 0);

            return (
              <g
                key={pt.month}
                className="m6-svg-point-group"
                onMouseEnter={() => setHoveredIdx(pt.idx)}
              >
                {/* Invisible wider hit zone for easy hover */}
                <rect
                  x={pt.x - plotW / 24}
                  y={padTop}
                  width={plotW / 12}
                  height={plotH + padBottom}
                  fill="transparent"
                />

                {showValueLabel && !hoveredPoint && (
                  <text
                    x={pt.idx === 0 ? pt.x : pt.x + 8}
                    y={Math.max(pt.y - 13, 12)}
                    textAnchor={pt.idx === 0 ? 'start' : 'start'}
                    className="m6-svg-value-label"
                    style={{
                      paintOrder: 'stroke',
                      stroke: 'var(--bg-surface, #ffffff)',
                      strokeWidth: 4,
                      strokeLinejoin: 'round',
                    }}
                  >
                    {formatShortMoney(pt.revenue)}
                  </text>
                )}

                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isHovered ? 6.5 : pt.revenue > 0 ? 4.5 : 3.5}
                  className={`m6-svg-dot ${pt.revenue > 0 ? 'has-val' : ''} ${
                    isHovered ? 'hovered' : ''
                  }`}
                />

                <text
                  x={pt.x}
                  y={padTop + plotH + 24}
                  textAnchor="middle"
                  className={`m6-svg-x-label ${isHovered ? 'hovered' : ''}`}
                >
                  T{pt.month}
                </text>
              </g>
            );
          })}
        </svg>

        {hoveredPoint && (
          <div
            className="m6-svg-tooltip"
            style={{
              left: `${Math.min(Math.max((hoveredPoint.x / W) * 100, 12), 88)}%`,
              top: `${Math.max((hoveredPoint.y / H) * 100 - 8, 6)}%`,
            }}
          >
            <div className="m6-svg-tooltip-title">
              Kỳ tháng {hoveredPoint.month}/{year}
            </div>
            <div className="m6-svg-tooltip-val">{formatVND(hoveredPoint.revenue)}</div>
            <div className="m6-svg-tooltip-sub">
              {hoveredPoint.paidInvoicesCount} hóa đơn đã thu
            </div>
          </div>
        )}
      </div>

      {/* Period quick legend table for crisp scannability */}
      <div className="m6-period-strip" aria-label="Tóm tắt doanh thu theo kỳ">
        {normalizedData.map((item) => (
          <button
            type="button"
            key={item.month}
            className={`m6-period-chip ${item.revenue > 0 ? 'has-val' : ''} ${
              hoveredIdx === item.month - 1 ? 'active' : ''
            }`}
            onMouseEnter={() => setHoveredIdx(item.month - 1)}
            onMouseLeave={() => setHoveredIdx(null)}
            title={`Kỳ T${item.month}/${year}: ${formatVND(item.revenue)} (${item.paidInvoicesCount} hóa đơn)`}
          >
            <span className="m6-period-month">T{item.month}</span>
            <span className="m6-period-val">{formatShortMoney(item.revenue)}</span>
          </button>
        ))}
      </div>
    </section>
  );
};

export default RevenueChart;