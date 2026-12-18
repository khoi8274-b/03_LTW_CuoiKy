import { getImageFullUrl } from '../../services/member6Api';

const STATUS_BADGE_MAP = {
  'Mới': 'm6-badge-new',
  'Đang xử lý': 'm6-badge-progress',
  'Xong': 'm6-badge-done',
};

const STATUS_STEPS = ['Mới', 'Đang xử lý', 'Xong'];

const MaintenanceCard = ({
  request,
  isLandlord = false,
  onStatusChange,
  isUpdating = false,
}) => {
  const { _id, title, description, imageUrl, status, createdAt, roomId, tenantId } = request;
  const currentStepIndex = STATUS_STEPS.indexOf(status);

  const formattedDate = new Date(createdAt).toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <article className="m6-card m6-maint-card">
      <div className="m6-maint-header">
        <div>
          <h3 className="m6-maint-title">{title}</h3>
          <p className="m6-maint-meta">
            Phòng <strong>{roomId?.roomNumber || 'N/A'}</strong>
            {roomId?.houseId?.name ? ` • ${roomId.houseId.name}` : ''} • {formattedDate}
          </p>
          {isLandlord && tenantId && (
            <p className="m6-maint-meta">
              Người gửi: <strong>{tenantId.fullName}</strong> ({tenantId.phone || tenantId.email})
            </p>
          )}
        </div>
        <span className={`m6-badge ${STATUS_BADGE_MAP[status] || ''}`}>{status}</span>
      </div>

      <p className="m6-maint-desc">{description}</p>

      {imageUrl && (
        <div className="m6-maint-image-box">
          <a href={getImageFullUrl(imageUrl)} target="_blank" rel="noreferrer">
            <img src={getImageFullUrl(imageUrl)} alt={`Ảnh sự cố ${title}`} />
          </a>
        </div>
      )}

      <div className="m6-stepper" aria-label="Tiến độ xử lý">
        {STATUS_STEPS.map((step, index) => (
          <div
            key={step}
            className={`m6-step ${index <= currentStepIndex ? 'm6-step-active' : ''}`}
          >
            <span className="m6-step-dot">{index + 1}</span>
            <span className="m6-step-label">{step}</span>
          </div>
        ))}
      </div>

      {isLandlord && onStatusChange && (
        <div className="m6-maint-actions">
          <label htmlFor={`status-${_id}`}>Cập nhật tiến độ:</label>
          <select
            id={`status-${_id}`}
            value={status}
            disabled={isUpdating}
            onChange={(e) => onStatusChange(_id, e.target.value)}
          >
            {STATUS_STEPS.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>
      )}
    </article>
  );
};

export default MaintenanceCard;
