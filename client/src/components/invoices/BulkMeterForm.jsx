import React from 'react';
import { calcTieredElectric, calcServiceItems } from '../../utils/invoiceCalculator';

const formatVND = (n) => Number(n || 0).toLocaleString('vi-VN') + ' đ';
const isEmpty = (v) => v === '' || v === null || v === undefined;

const BulkMeterForm = ({ rows, values, errors, onChange, onSubmit }) => {
  if (!rows.length) {
    return <p className="inv-empty">Chưa có phòng nào đang thuê để chốt số.</p>;
  }

  const allBilled = rows.every((r) => r.alreadyBilled);

  return (
    <form className="inv-card" onSubmit={onSubmit}>
      <div className="inv-flex-between inv-card-head">
        <div>
          <h3>Bảng chốt chỉ số điện nước</h3>
          <p className="inv-muted">
            Tiền điện tự tính theo biểu giá bậc thang; dịch vụ chỉ tính các mục phòng có tích.
          </p>
        </div>
        <button
          type="submit"
          className="inv-btn inv-btn-primary"
          disabled={allBilled}
        >
          {allBilled ? 'Đã chốt hết phòng' : 'Lưu & Xuất hóa đơn'}
        </button>
      </div>

      <div className="inv-table-wrap">
        <table className="inv-table">
          <thead>
            <tr>
              <th>Phòng</th>
              <th>Người thuê</th>
              <th>Số người</th>
              <th>Điện (kWh)</th>
              <th>Nước (m³)</th>
              <th>Dịch vụ phòng</th>
              <th className="inv-num">Tạm tính</th>
              <th>Trạng thái</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const val = values[r.roomId] || {};
              const err = errors[r.roomId];

              const oldEVal = val.oldElectric ?? r.oldElectric ?? 0;
              const newEVal = val.newElectric ?? '';
              const oldWVal = val.oldWater ?? r.oldWater ?? 0;
              const newWVal = val.newWater ?? '';
              const occVal = val.occupants ?? r.occupants ?? 1;

              const parsedOcc = isEmpty(occVal) ? 1 : Number(occVal);
              const validOcc =
                Number.isInteger(parsedOcc) && parsedOcc >= 0 ? parsedOcc : null;

              const serviceResult =
                validOcc === null
                  ? { items: [], totalFee: 0 }
                  : Array.isArray(r.amenities)
                  ? calcServiceItems(r.amenities, validOcc)
                  : {
                      items: Array.isArray(r.serviceItems) ? r.serviceItems : [],
                      totalFee: Number(r.serviceFee || 0),
                    };

              const hasElectric =
                !isEmpty(oldEVal) &&
                !isEmpty(newEVal) &&
                Number.isFinite(Number(oldEVal)) &&
                Number.isFinite(Number(newEVal)) &&
                Number(oldEVal) >= 0 &&
                Number(newEVal) >= Number(oldEVal);

              const eUsage = hasElectric
                ? Math.round((Number(newEVal) - Number(oldEVal)) * 100) / 100
                : null;
              const electricResult = hasElectric ? calcTieredElectric(eUsage) : null;

              const wPrice = Number(r.waterPrice ?? 20000);
              const hasWater =
                !isEmpty(oldWVal) &&
                !isEmpty(newWVal) &&
                Number.isFinite(Number(oldWVal)) &&
                Number.isFinite(Number(newWVal)) &&
                Number(oldWVal) >= 0 &&
                Number(newWVal) >= Number(oldWVal);

              const wUsage = hasWater
                ? Math.round((Number(newWVal) - Number(oldWVal)) * 100) / 100
                : null;
              const waterAmount = hasWater ? Math.round(wUsage * wPrice) : 0;

              const rentAmount = Number(r.monthlyRent || 0);
              const previewTotal =
                hasElectric && hasWater && validOcc !== null
                  ? Math.round(
                      rentAmount +
                        electricResult.totalAmount +
                        waterAmount +
                        serviceResult.totalFee
                    )
                  : null;

              return (
                <React.Fragment key={r.roomId}>
                  <tr
                    className={`${err ? 'inv-row-err' : ''} ${
                      r.alreadyBilled ? 'inv-row-billed' : ''
                    }`.trim()}
                  >
                    <td>
                      <strong>{r.roomNumber}</strong>
                      {r.houseName && <div className="inv-room-sub">{r.houseName}</div>}
                    </td>

                    <td>{r.tenantName}</td>

                    <td>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        className="inv-input inv-input-occ"
                        aria-label={`Số người ở ${r.roomNumber}`}
                        disabled={r.alreadyBilled}
                        value={occVal}
                        onChange={(e) => onChange(r.roomId, 'occupants', e.target.value)}
                      />
                    </td>

                    <td>
                      <div className="inv-meter-group">
                        <label className="inv-meter-field">
                          <span className="inv-meter-tag">Cũ</span>
                          <input
                            type="number"
                            min="0"
                            step="any"
                            className="inv-input"
                            aria-label={`Điện cũ ${r.roomNumber}`}
                            disabled={r.alreadyBilled}
                            value={oldEVal}
                            onChange={(e) =>
                              onChange(r.roomId, 'oldElectric', e.target.value)
                            }
                          />
                        </label>
                        <label className="inv-meter-field">
                          <span className="inv-meter-tag">Mới</span>
                          <input
                            type="number"
                            min="0"
                            step="any"
                            className="inv-input"
                            placeholder="Số mới"
                            aria-label={`Điện mới ${r.roomNumber}`}
                            disabled={r.alreadyBilled}
                            value={newEVal}
                            onChange={(e) =>
                              onChange(r.roomId, 'newElectric', e.target.value)
                            }
                          />
                        </label>
                      </div>
                      {electricResult && (
                        <div className="inv-meter-sub">
                          {eUsage} kWh
                          {electricResult.breakdown.length > 0
                            ? ` (${electricResult.breakdown.length} bậc)`
                            : ''}{' '}
                          = <strong>{formatVND(electricResult.totalAmount)}</strong>
                        </div>
                      )}
                    </td>

                    <td>
                      <div className="inv-meter-group">
                        <label className="inv-meter-field">
                          <span className="inv-meter-tag">Cũ</span>
                          <input
                            type="number"
                            min="0"
                            step="any"
                            className="inv-input"
                            aria-label={`Nước cũ ${r.roomNumber}`}
                            disabled={r.alreadyBilled}
                            value={oldWVal}
                            onChange={(e) =>
                              onChange(r.roomId, 'oldWater', e.target.value)
                            }
                          />
                        </label>
                        <label className="inv-meter-field">
                          <span className="inv-meter-tag">Mới</span>
                          <input
                            type="number"
                            min="0"
                            step="any"
                            className="inv-input"
                            placeholder="Số mới"
                            aria-label={`Nước mới ${r.roomNumber}`}
                            disabled={r.alreadyBilled}
                            value={newWVal}
                            onChange={(e) =>
                              onChange(r.roomId, 'newWater', e.target.value)
                            }
                          />
                        </label>
                      </div>
                      {hasWater && (
                        <div className="inv-meter-sub">
                          {wUsage} m³ × {formatVND(wPrice)} ={' '}
                          <strong>{formatVND(waterAmount)}</strong>
                        </div>
                      )}
                    </td>

                    <td>
                      {validOcc === null ? (
                        <span className="inv-muted">Số người không hợp lệ</span>
                      ) : serviceResult.items.length === 0 ? (
                        <span className="inv-muted">Không có</span>
                      ) : (
                        <div className="inv-service-list">
                          {serviceResult.items.map((svc) => (
                            <span key={svc.key} className="inv-service-chip">
                              {svc.label}: {formatVND(svc.amount)}
                            </span>
                          ))}
                        </div>
                      )}
                    </td>

                    <td className="inv-num">
                      {previewTotal !== null ? (
                        <>
                          <strong className="inv-preview-total">
                            {formatVND(previewTotal)}
                          </strong>
                          <div className="inv-preview-sub">
                            Thuê {formatVND(rentAmount)} + DV{' '}
                            {formatVND(serviceResult.totalFee)}
                          </div>
                        </>
                      ) : (
                        <>
                          <span className="inv-muted">—</span>
                          <div className="inv-preview-sub">
                            Thuê: {formatVND(rentAmount)}
                          </div>
                        </>
                      )}
                    </td>

                    <td>
                      <span
                        className={`inv-badge ${
                          r.alreadyBilled ? 'paid' : 'pending'
                        }`}
                      >
                        {r.alreadyBilled ? 'Đã chốt' : 'Chưa chốt'}
                      </span>
                    </td>
                  </tr>

                  {err && (
                    <tr className="inv-err-msg">
                      <td colSpan="8">
                        ⚠ {r.roomNumber}: {err}
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </form>
  );
};

export default BulkMeterForm;