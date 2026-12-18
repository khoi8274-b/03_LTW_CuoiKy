import { useState, useEffect } from 'react';

const getRoomName = (room) => room?.roomNumber || room?.name || 'Phòng';

const MaintenanceForm = ({ rooms = [], onSubmit, isSubmitting }) => {
  const [selectedRoomId, setSelectedRoomId] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [image, setImage] = useState(null);
  const [localError, setLocalError] = useState('');

  // Tự động chọn phòng đầu tiên khi tải xong danh sách phòng của người thuê
  useEffect(() => {
    if (rooms.length > 0 && !rooms.some((r) => r._id === selectedRoomId)) {
      setSelectedRoomId(rooms[0]._id);
    }
  }, [rooms, selectedRoomId]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLocalError('');

    if (rooms.length > 0 && !selectedRoomId) {
      setLocalError('Vui lòng chọn phòng gặp sự cố.');
      return;
    }
    if (title.trim().length < 5) {
      setLocalError('Tiêu đề sự cố phải có ít nhất 5 ký tự.');
      return;
    }
    if (description.trim().length < 10) {
      setLocalError('Mô tả chi tiết phải có ít nhất 10 ký tự.');
      return;
    }

    const formData = new FormData();
    if (selectedRoomId) formData.append('roomId', selectedRoomId);
    formData.append('title', title.trim());
    formData.append('description', description.trim());
    if (image) formData.append('image', image);

    const ok = await onSubmit(formData);
    if (ok) {
      setTitle('');
      setDescription('');
      setImage(null);
      e.target.reset();
    }
  };

  return (
    <form className="m6-form-card" onSubmit={handleSubmit}>
      <h2 className="m6-section-title">Gửi yêu cầu sửa chữa mới</h2>

      {localError && <div className="m6-alert m6-alert-error">{localError}</div>}

      <div className="m6-form-group">
        <label htmlFor="m6-room">Phòng gặp sự cố *</label>
        {rooms.length === 0 ? (
          <input
            id="m6-room"
            type="text"
            disabled
            value="Bạn chưa có hợp đồng thuê phòng hiệu lực"
          />
        ) : (
          <select
            id="m6-room"
            value={selectedRoomId}
            onChange={(e) => setSelectedRoomId(e.target.value)}
            required
          >
            {rooms.map((room) => (
              <option key={room._id} value={room._id}>
                Phòng {getRoomName(room)}
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="m6-form-group">
        <label htmlFor="m6-title">Tiêu đề sự cố *</label>
        <input
          id="m6-title"
          type="text"
          placeholder="VD: Hỏng vòi nước bồn rửa mặt"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
        />
      </div>

      <div className="m6-form-group">
        <label htmlFor="m6-desc">Mô tả chi tiết *</label>
        <textarea
          id="m6-desc"
          rows="4"
          placeholder="Mô tả rõ tình trạng hư hỏng để chủ trọ chuẩn bị dụng cụ sửa chữa..."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          required
        />
      </div>

      <div className="m6-form-group">
        <label htmlFor="m6-image">Hình ảnh minh chứng (tùy chọn, tối đa 5MB)</label>
        <input
          id="m6-image"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => setImage(e.target.files?.[0] || null)}
        />
      </div>

      <button
        type="submit"
        className="m6-btn m6-btn-primary"
        disabled={isSubmitting || rooms.length === 0}
      >
        {isSubmitting ? 'Đang gửi...' : 'Gửi yêu cầu sửa chữa'}
      </button>
    </form>
  );
};

export default MaintenanceForm;