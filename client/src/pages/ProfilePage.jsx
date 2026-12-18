import { useEffect, useState } from 'react';
import axiosClient from '../api/axiosClient';
import './ProfilePage.css';

const syncLocalUser = (updatedUser) => {
  ['userInfo', 'user'].forEach((key) => {
    const raw = localStorage.getItem(key);
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw);
      const next = parsed?.user
        ? { ...parsed, user: { ...parsed.user, ...updatedUser } }
        : { ...parsed, ...updatedUser };
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      // bỏ qua lỗi parse
    }
  });
  window.dispatchEvent(new Event('auth-user-updated'));
};

export default function ProfilePage() {
  const [profile, setProfile] = useState(null);
  const [stats, setStats] = useState({});
  const [loading, setLoading] = useState(true);

  const [infoForm, setInfoForm] = useState({ name: '', phone: '' });
  const [infoMsg, setInfoMsg] = useState({ type: '', text: '' });
  const [savingInfo, setSavingInfo] = useState(false);

  const [pwdForm, setPwdForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [showPwd, setShowPwd] = useState(false);
  const [pwdMsg, setPwdMsg] = useState({ type: '', text: '' });
  const [savingPwd, setSavingPwd] = useState(false);

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const res = await axiosClient.get('/auth/profile');
        const user = res.data?.data;
        setProfile(user);
        setStats(res.data?.stats || {});
        setInfoForm({
          name: user?.name || user?.fullName || '',
          phone: user?.phone || '',
        });
      } catch (err) {
        setInfoMsg({
          type: 'error',
          text: err.response?.data?.message || 'Không tải được thông tin cá nhân.',
        });
      } finally {
        setLoading(false);
      }
    };
    fetchProfile();
  }, []);

  const handleSaveInfo = async (e) => {
    e.preventDefault();
    setInfoMsg({ type: '', text: '' });
    setSavingInfo(true);
    try {
      const res = await axiosClient.put('/auth/profile', infoForm);
      const updated = res.data?.data;
      setProfile(updated);
      syncLocalUser(updated);
      setInfoMsg({ type: 'success', text: res.data?.message || 'Đã lưu thay đổi!' });
    } catch (err) {
      setInfoMsg({
        type: 'error',
        text: err.response?.data?.message || 'Cập nhật thất bại.',
      });
    } finally {
      setSavingInfo(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPwdMsg({ type: '', text: '' });

    if (pwdForm.newPassword.length < 6) {
      return setPwdMsg({ type: 'error', text: 'Mật khẩu mới phải có ít nhất 6 ký tự.' });
    }
    if (pwdForm.newPassword !== pwdForm.confirmPassword) {
      return setPwdMsg({ type: 'error', text: 'Xác nhận mật khẩu mới không khớp.' });
    }

    setSavingPwd(true);
    try {
      const res = await axiosClient.put('/auth/change-password', pwdForm);
      setPwdMsg({ type: 'success', text: res.data?.message || 'Đổi mật khẩu thành công!' });
      setPwdForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      setPwdMsg({
        type: 'error',
        text: err.response?.data?.message || 'Đổi mật khẩu thất bại.',
      });
    } finally {
      setSavingPwd(false);
    }
  };

  if (loading) {
    return <div className="pf-page"><p>Đang tải thông tin cá nhân...</p></div>;
  }

  const displayName = profile?.name || profile?.fullName || 'Người dùng';
  const isLandlord = profile?.role === 'landlord';

  return (
    <div className="pf-page">
      {/* Thẻ tổng quan tài khoản */}
      <div className="pf-hero">
        <div className="pf-avatar">{(displayName[0] || 'U').toUpperCase()}</div>
        <div className="pf-hero-info">
          <h2>{displayName}</h2>
          <p>{profile?.email}</p>
          <span className={`pf-role ${isLandlord ? 'landlord' : 'tenant'}`}>
            {isLandlord ? 'Chủ trọ' : 'Người thuê phòng'}
          </span>
        </div>
      </div>

      <div className="pf-grid">
        {/* Cột 1: Thông tin chi tiết & cập nhật */}
        <section className="pf-card">
          <h3>Thông tin tài khoản</h3>

          <div className="pf-readonly-list">
            <div>
              <span>Mã tài khoản</span>
              <strong className="pf-mono">{profile?._id}</strong>
            </div>
            <div>
              <span>Email đăng nhập</span>
              <strong>{profile?.email}</strong>
            </div>
            <div>
              <span>Vai trò</span>
              <strong>{isLandlord ? 'Chủ trọ (Landlord)' : 'Người thuê (Tenant)'}</strong>
            </div>
            <div>
              <span>Ngày tạo tài khoản</span>
              <strong>
                {profile?.createdAt
                  ? new Date(profile.createdAt).toLocaleDateString('vi-VN')
                  : '—'}
              </strong>
            </div>
            {isLandlord && stats.totalHouses !== undefined && (
              <div>
                <span>Số dãy trọ quản lý</span>
                <strong>{stats.totalHouses} dãy</strong>
              </div>
            )}
            {stats.activeContracts !== undefined && (
              <div>
                <span>Hợp đồng đang hiệu lực</span>
                <strong>{stats.activeContracts} hợp đồng</strong>
              </div>
            )}
          </div>

          <hr className="pf-divider" />

          <form onSubmit={handleSaveInfo} className="pf-form">
            <h4>Cập nhật liên hệ</h4>
            {infoMsg.text && (
              <div className={`pf-alert ${infoMsg.type}`}>{infoMsg.text}</div>
            )}

            <label>
              Họ và tên *
              <input
                type="text"
                value={infoForm.name}
                onChange={(e) => setInfoForm({ ...infoForm, name: e.target.value })}
                required
              />
            </label>

            <label>
              Số điện thoại
              <input
                type="tel"
                placeholder="VD: 0912345678"
                value={infoForm.phone}
                onChange={(e) => setInfoForm({ ...infoForm, phone: e.target.value })}
              />
            </label>

            <button type="submit" className="pf-btn-primary" disabled={savingInfo}>
              {savingInfo ? 'Đang lưu...' : 'Lưu thông tin'}
            </button>
          </form>
        </section>

        {/* Cột 2: Đổi mật khẩu */}
        <section className="pf-card">
          <div className="pf-card-head">
            <h3>Đổi mật khẩu</h3>
            <button
              type="button"
              className="pf-toggle-eye"
              onClick={() => setShowPwd((v) => !v)}
            >
              {showPwd ? '🙈 Ẩn' : '👁 Hiện'}
            </button>
          </div>

          <form onSubmit={handleChangePassword} className="pf-form">
            {pwdMsg.text && (
              <div className={`pf-alert ${pwdMsg.type}`}>{pwdMsg.text}</div>
            )}

            <label>
              Mật khẩu hiện tại *
              <input
                type={showPwd ? 'text' : 'password'}
                value={pwdForm.currentPassword}
                onChange={(e) =>
                  setPwdForm({ ...pwdForm, currentPassword: e.target.value })
                }
                required
              />
            </label>

            <label>
              Mật khẩu mới * (tối thiểu 6 ký tự)
              <input
                type={showPwd ? 'text' : 'password'}
                value={pwdForm.newPassword}
                onChange={(e) => setPwdForm({ ...pwdForm, newPassword: e.target.value })}
                required
              />
            </label>

            <label>
              Xác nhận mật khẩu mới *
              <input
                type={showPwd ? 'text' : 'password'}
                value={pwdForm.confirmPassword}
                onChange={(e) =>
                  setPwdForm({ ...pwdForm, confirmPassword: e.target.value })
                }
                required
              />
            </label>

            <button type="submit" className="pf-btn-primary" disabled={savingPwd}>
              {savingPwd ? 'Đang cập nhật...' : 'Cập nhật mật khẩu'}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}