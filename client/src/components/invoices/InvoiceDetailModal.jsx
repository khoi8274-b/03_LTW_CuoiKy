import React, { useEffect } from 'react';

const formatVND = (n) => Number(n || 0).toLocaleString('vi-VN') + ' đ';

const InvoiceDetailModal = ({ invoice, onClose }) => {
  useEffect(() => {
    if (!invoice) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [invoice, onClose]);

  if (!invoice) return null;

  const house = invoice.roomId?.houseId || {};
  const tenant = invoice.contractId?.tenant || invoice.contractId?.tenantId || {};
  const roomName = invoice.roomId?.roomNumber || invoice.roomId?.name || 'Phòng';

  const isNewSnapshot = invoice.electricPricingMode === 'tiered';

  const rent = isNewSnapshot
    ? Number(invoice.rentAmount ?? 0)
    : Number(
        invoice.contractId?.rent ??
          invoice.contractId?.monthlyRent ??
          invoice.roomId?.price ??
          0
      );

  const eUsed =
    invoice.electricUsage ??
    Math.max(0, Number(invoice.newElectric || 0) - Number(invoice.oldElectric || 0));
  const wUsed =
    invoice.waterUsage ??
    Math.max(0, Number(invoice.newWater || 0) - Number(invoice.oldWater || 0));

  const legacyERate = house.electricPrice ?? 3500;
  const eAmount = isNewSnapshot
    ? Number(invoice.electricAmount ?? 0)
    : eUsed * legacyERate;

  const wRate = isNewSnapshot
    ? Number(invoice.waterPrice ?? house.waterPrice ?? 20000)
    : Number(house.waterPrice ?? 20000);
  const wAmount = isNewSnapshot ? Number(invoice.waterAmount ?? 0) : wUsed * wRate;

  const electricBreakdown = Array.isArray(invoice.electricBreakdown)
    ? invoice.electricBreakdown
    : [];
  const serviceItems = Array.isArray(invoice.serviceItems)
    ? invoice.serviceItems
    : [];
  const legacyServiceFee = Number(invoice.serviceFee || house.serviceFee || 0);

  return (
    <>
      <style>{`
        @media print {
          body * {
            visibility: hidden !important;
          }
          #printable-invoice-area,
          #printable-invoice-area * {
            visibility: visible !important;
          }
          #printable-invoice-area {
            position: fixed !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            max-width: 100% !important;
            max-height: none !important;
            overflow: visible !important;
            border-radius: 0 !important;
            background: #ffffff !important;
            color: #0f172a !important;
            box-shadow: none !important;
            border: none !important;
            padding: 24px !important;
          }
          #printable-invoice-area .no-print {
            display: none !important;
          }
          #printable-invoice-area table,
          #printable-invoice-area th,
          #printable-invoice-area td {
            border-color: #cbd5e1 !important;
            color: #0f172a !important;
            background: #ffffff !important;
          }
          #printable-invoice-area .inv-sub-row td {
            background: #f8fafc !important;
            color: #334155 !important;
          }
          #printable-invoice-area .inv-total-row td {
            background: #eff6ff !important;
            color: #0f172a !important;
          }
        }
      `}</style>

      <div className="inv-modal-bg" onClick={onClose}>
        <div
          id="printable-invoice-area"
          className="inv-modal"
          role="dialog"
          aria-modal="true"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="inv-modal-head">
            <div>
              <h3 className="inv-modal-title">
                PHIẾU BÁO TIỀN PHÒNG THÁNG {invoice.month}/{invoice.year}
              </h3>
              {house.name && (
                <p className="inv-modal-subtitle">
                  Khu trọ: <strong>{house.name}</strong>
                  {house.address ? ` — ${house.address}` : ''}
                </p>
              )}
            </div>
            <span className={`inv-badge ${invoice.isPaid ? 'paid' : 'unpaid'}`}>
              {invoice.isPaid ? 'Đã thanh toán' : 'Chưa thanh toán'}
            </span>
          </div>

          <div className="inv-modal-meta">
            <div>
              Phòng thuê: <strong>Phòng {roomName}</strong>
            </div>
            <div>
              Người thuê: <strong>{tenant.name || tenant.fullName || 'Khách thuê'}</strong>
              {tenant.phone ? ` — SĐT: ${tenant.phone}` : ''}
            </div>
            {isNewSnapshot && (
              <div>
                Số người ở thực tế: <strong>{invoice.occupants ?? 1} người</strong>
              </div>
            )}
            <div>
              Ngày lập phiếu:{' '}
              {new Date(invoice.createdAt || Date.now()).toLocaleDateString('vi-VN')}
            </div>
          </div>

          <div className="inv-table-wrap">
            <table className="inv-table">
              <thead>
                <tr>
                  <th>Khoản mục</th>
                  <th>Chi tiết chỉ số / đơn giá</th>
                  <th className="inv-num">Thành tiền</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Tiền thuê phòng</td>
                  <td>Cố định theo hợp đồng</td>
                  <td className="inv-num">{formatVND(rent)}</td>
                </tr>

                {isNewSnapshot ? (
                  <>
                    <tr>
                      <td>
                        <strong>Tiền điện (bậc thang)</strong>
                      </td>
                      <td>
                        Chỉ số: {invoice.oldElectric} → {invoice.newElectric} ({eUsed} kWh)
                      </td>
                      <td className="inv-num">
                        <strong>{formatVND(eAmount)}</strong>
                      </td>
                    </tr>
                    {electricBreakdown.map((b) => (
                      <tr key={b.tier} className="inv-sub-row">
                        <td className="inv-indent">↳ {b.label}</td>
                        <td>
                          {b.kwh} kWh × {formatVND(b.unitPrice)}
                        </td>
                        <td className="inv-num">{formatVND(b.amount)}</td>
                      </tr>
                    ))}
                    {Number(invoice.electricVatAmount || 0) > 0 && (
                      <tr className="inv-sub-row">
                        <td className="inv-indent">
                          ↳ Thuế VAT điện ({Math.round((invoice.electricVatRate || 0) * 100)}%)
                        </td>
                        <td>Tính trên {formatVND(invoice.electricSubTotal)}</td>
                        <td className="inv-num">
                          {formatVND(invoice.electricVatAmount)}
                        </td>
                      </tr>
                    )}
                  </>
                ) : (
                  <tr>
                    <td>Tiền điện</td>
                    <td>
                      Chỉ số: {invoice.oldElectric} → {invoice.newElectric} ({eUsed} kWh ×{' '}
                      {formatVND(legacyERate)})
                    </td>
                    <td className="inv-num">{formatVND(eAmount)}</td>
                  </tr>
                )}

                <tr>
                  <td>Tiền nước</td>
                  <td>
                    Chỉ số: {invoice.oldWater} → {invoice.newWater} ({wUsed} m³ ×{' '}
                    {formatVND(wRate)})
                  </td>
                  <td className="inv-num">{formatVND(wAmount)}</td>
                </tr>

                {serviceItems.length > 0 ? (
                  serviceItems.map((svc) => (
                    <tr key={svc.key}>
                      <td>{svc.label}</td>
                      <td>
                        {svc.per === 'person'
                          ? `${svc.quantity} người × ${formatVND(svc.unitPrice)}`
                          : `${formatVND(svc.unitPrice)}/${svc.unitLabel || 'phòng'}`}
                      </td>
                      <td className="inv-num">{formatVND(svc.amount)}</td>
                    </tr>
                  ))
                ) : !isNewSnapshot && legacyServiceFee > 0 ? (
                  <tr>
                    <td>Phí dịch vụ chung</td>
                    <td>Theo biểu phí cũ</td>
                    <td className="inv-num">{formatVND(legacyServiceFee)}</td>
                  </tr>
                ) : null}

                <tr className="inv-total-row">
                  <td colSpan="2">
                    <strong>TỔNG CỘNG THANH TOÁN</strong>
                  </td>
                  <td className="inv-num inv-total-amount">
                    <strong>{formatVND(invoice.totalAmount)}</strong>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="inv-modal-footer no-print">
            <button type="button" className="inv-btn" onClick={() => window.print()}>
              🖨️ Xuất / In PDF
            </button>
            <button type="button" className="inv-btn inv-btn-primary" onClick={onClose}>
              Đóng
            </button>
          </div>
        </div>
      </div>
    </>
  );
};

export default InvoiceDetailModal;