// Đơn giá tham khảo 6 bậc sinh hoạt (VNĐ/kWh, chưa gồm VAT) — chỉnh lại theo biểu giá EVN mới nhất khi áp dụng
export const DEFAULT_ELECTRIC_TIERS = [
  { tier: 1, label: 'Bậc 1 (0–50 kWh)', limit: 50, price: 1984 },
  { tier: 2, label: 'Bậc 2 (51–100 kWh)', limit: 50, price: 2050 },
  { tier: 3, label: 'Bậc 3 (101–200 kWh)', limit: 100, price: 2380 },
  { tier: 4, label: 'Bậc 4 (201–300 kWh)', limit: 100, price: 2998 },
  { tier: 5, label: 'Bậc 5 (301–400 kWh)', limit: 100, price: 3350 },
  { tier: 6, label: 'Bậc 6 (Trên 400 kWh)', limit: Infinity, price: 3460 },
];

export const DEFAULT_ELECTRIC_VAT_RATE = 0; // Đổi thành 0.08 nếu muốn cộng 8% VAT vào tiền điện

export const normalizeKey = (str = '') =>
  String(str)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

// Đồng bộ 100% tên gọi & đơn giá với MyRoomPage.jsx
export const PAID_SERVICE_DEFS = [
  {
    key: 'wifi',
    icon: '📶',
    label: 'Wi-Fi',
    per: 'room',
    unitLabel: 'phòng',
    unitPrice: 100000,
    aliases: ['wifi', 'wi fi', 'internet'],
  },
  {
    key: 'parking',
    icon: '🛵',
    label: 'Nhà xe',
    per: 'person',
    unitLabel: 'người',
    unitPrice: 50000,
    aliases: ['nha xe', 'gui xe', 'de xe', 'bai xe', 'cho de xe', 'gui xe may', 'de xe may'],
  },
  {
    key: 'washing',
    icon: '🧺',
    label: 'Máy giặt',
    per: 'person',
    unitLabel: 'người',
    unitPrice: 40000,
    aliases: ['may giat', 'may giat chung', 'giat chung'],
  },
  {
    key: 'cleaning',
    icon: '🧹',
    label: 'Vệ sinh chung',
    per: 'room',
    unitLabel: 'tháng',
    unitPrice: 50000,
    aliases: ['ve sinh chung', 'don ve sinh', 've sinh', 'phi ve sinh'],
  },
];

export const findPaidService = (amenity) => {
  const norm = normalizeKey(amenity);
  // Tránh nhận nhầm "Vệ sinh khép kín" thành "Vệ sinh chung"
  if (!norm || norm.includes('khep kin')) return null;
  const compact = norm.replace(/\s+/g, '');
  return (
    PAID_SERVICE_DEFS.find((svc) =>
      svc.aliases.some((alias) => {
        const aliasCompact = alias.replace(/\s+/g, '');
        return norm === alias || compact === aliasCompact;
      })
    ) || null
  );
};

const toNonNegNumber = (value, fieldLabel) => {
  if (value === '' || value === null || value === undefined) {
    throw new Error(`Thiếu giá trị ${fieldLabel}`);
  }
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) {
    throw new Error(`${fieldLabel} phải là số không âm hợp lệ`);
  }
  return num;
};

// Tính tiền điện bậc thang lũy tiến
export const calcTieredElectric = (
  usage,
  tiers = DEFAULT_ELECTRIC_TIERS,
  vatRate = DEFAULT_ELECTRIC_VAT_RATE
) => {
  const safeUsage = Math.max(0, Number(usage) || 0);
  const safeVatRate = Math.max(0, Number(vatRate) || 0);
  const sortedTiers = [...tiers].sort((a, b) => a.tier - b.tier);

  let remaining = safeUsage;
  const breakdown = [];

  for (const t of sortedTiers) {
    if (remaining <= 0) break;
    const capacity = Number.isFinite(t.limit) ? Number(t.limit) : remaining;
    const kwh = Math.min(remaining, capacity);
    const unitPrice = Number(t.price) || 0;
    const amount = Math.round(kwh * unitPrice);

    breakdown.push({
      tier: t.tier,
      label: t.label,
      kwh,
      unitPrice,
      amount,
    });

    remaining -= kwh;
  }

  const subTotal = breakdown.reduce((sum, item) => sum + item.amount, 0);
  const vatAmount = Math.round(subTotal * safeVatRate);

  return {
    usage: safeUsage,
    breakdown,
    subTotal,
    vatRate: safeVatRate,
    vatAmount,
    totalAmount: subTotal + vatAmount,
  };
};

// Tính danh sách dịch vụ có tính phí theo đúng mục phòng có tích trong amenities
export const calcServiceItems = (amenities = [], occupants = 1) => {
  const safeAmenities = Array.isArray(amenities) ? amenities : [];
  const safeOccupants = Number(occupants);

  if (!Number.isInteger(safeOccupants) || safeOccupants < 0) {
    throw new Error('Số người ở thực tế phải là số nguyên không âm');
  }

  // Dùng filter theo PAID_SERVICE_DEFS để tránh tính trùng nếu room có cả "Wi-Fi" và "Internet"
  const activeDefs = PAID_SERVICE_DEFS.filter((svc) =>
    safeAmenities.some((am) => findPaidService(am)?.key === svc.key)
  );

  const items = activeDefs.map((svc) => {
    const quantity = svc.per === 'person' ? safeOccupants : 1;
    const amount = Math.round(quantity * svc.unitPrice);
    return {
      key: svc.key,
      label: svc.label,
      per: svc.per,
      unitLabel: svc.unitLabel,
      quantity,
      unitPrice: svc.unitPrice,
      amount,
    };
  });

  const totalFee = items.reduce((sum, item) => sum + item.amount, 0);
  return { items, totalFee };
};

// Hàm tổng hợp toàn bộ hóa đơn
export const calculateInvoice = ({
  rent,
  electricOld,
  electricNew,
  waterOld,
  waterNew,
  waterPrice,
  amenities = [],
  occupants = 1,
  electricTiers = DEFAULT_ELECTRIC_TIERS,
  electricVatRate = DEFAULT_ELECTRIC_VAT_RATE,
}) => {
  const safeRent = toNonNegNumber(rent, 'tiền thuê phòng');
  const eOld = toNonNegNumber(electricOld, 'chỉ số điện cũ');
  const eNew = toNonNegNumber(electricNew, 'chỉ số điện mới');
  const wOld = toNonNegNumber(waterOld, 'chỉ số nước cũ');
  const wNew = toNonNegNumber(waterNew, 'chỉ số nước mới');
  const wPrice = toNonNegNumber(waterPrice, 'đơn giá nước');

  if (eNew < eOld) throw new Error('Chỉ số điện mới không được nhỏ hơn chỉ số điện cũ');
  if (wNew < wOld) throw new Error('Chỉ số nước mới không được nhỏ hơn chỉ số nước cũ');

  const electricUsage = Math.round((eNew - eOld) * 100) / 100;
  const waterUsage = Math.round((wNew - wOld) * 100) / 100;

  const electric = calcTieredElectric(electricUsage, electricTiers, electricVatRate);
  const waterAmount = Math.round(waterUsage * wPrice);
  const services = calcServiceItems(amenities, occupants);

  const totalAmount = Math.round(
    safeRent + electric.totalAmount + waterAmount + services.totalFee
  );

  return {
    rent: Math.round(safeRent),
    occupants: Number(occupants),
    electricOld: eOld,
    electricNew: eNew,
    electricUsage,
    electricPricingMode: 'tiered',
    electricBreakdown: electric.breakdown,
    electricSubTotal: electric.subTotal,
    electricVatRate: electric.vatRate,
    electricVatAmount: electric.vatAmount,
    electricAmount: electric.totalAmount,
    waterOld: wOld,
    waterNew: wNew,
    waterUsage,
    waterPrice: wPrice,
    waterAmount,
    serviceItems: services.items,
    serviceFee: services.totalFee,
    totalAmount,
  };
};