import { useState, useEffect } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useSettings } from '../../context/SettingsContext';
import SettingsModal from '../settings/SettingsModal';
import './MainLayout.css';

const readStoredUser = () => {
  try {
    const raw = JSON.parse(
      localStorage.getItem('userInfo') || localStorage.getItem('user') || 'null'
    );
    return raw?.user || raw || null;
  } catch {
    return null;
  }
};

const MainLayout = () => {
  const { user, logout } = useAuth();
  const themeCtx = useTheme?.() || {};
  const { openSettings } = useSettings();
  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [freshUser, setFreshUser] = useState(null);

  useEffect(() => {
    const onUpdated = () => setFreshUser(readStoredUser());
    window.addEventListener('auth-user-updated', onUpdated);
    return () => window.removeEventListener('auth-user-updated', onUpdated);
  }, []);

  const currentUser = freshUser || user?.user || user || readStoredUser() || null;
  const role = currentUser?.role || 'guest';
  const displayName =
    currentUser?.name ||
    currentUser?.fullName ||
    currentUser?.email?.split('@')[0] ||
    '';

  const isDark = themeCtx.theme === 'dark' || themeCtx.darkMode === true;

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
  }, [isDark]);

  const handleLogout = () => {
    if (typeof logout === 'function') {
      logout();
    } else {
      localStorage.removeItem('userInfo');
      localStorage.removeItem('user');
      localStorage.removeItem('token');
    }
    setFreshUser(null);
    setMobileOpen(false);
    navigate('/');
  };

  const navItems =
    role === 'landlord'
      ? [
          { to: '/landlord/dashboard', label: 'Thống kê', icon: '📊' },
          { to: '/landlord/rooms', label: 'Dãy & Phòng', icon: '🏢' },
          { to: '/landlord/contracts', label: 'Hợp đồng', icon: '📝' },
          { to: '/landlord/invoices', label: 'Hóa đơn', icon: '🧾' },
          { to: '/maintenances', label: 'Sửa chữa', icon: '🛠️' },
          { to: '/landlord/contacts', label: 'Khách liên hệ', icon: '📞' },
          { to: '/profile', label: 'Thông tin cá nhân', icon: '👤' },
        ]
      : role === 'tenant'
      ? [
          { to: '/tenant/my-room', label: 'Phòng của tôi', icon: '🔑' },
          { to: '/tenant/rooms', label: 'Phòng trống', icon: '🏠' },
          { to: '/tenant/invoices', label: 'Hóa đơn', icon: '🧾' },
          { to: '/maintenances', label: 'Sửa chữa', icon: '🛠️' },
          { to: '/profile', label: 'Thông tin cá nhân', icon: '👤' },
        ]
      : [
          { to: '/', label: 'Phòng trống', icon: '🏠', end: true },
          { to: '/login', label: 'Đăng nhập', icon: '🔐' },
          { to: '/register', label: 'Đăng ký', icon: '✨' },
        ];

  const roleBadgeText =
    role === 'landlord' ? 'Chủ trọ' : role === 'tenant' ? 'Người thuê' : 'Khách tham quan';

  return (
    <div className="app-shell">
      <button
        type="button"
        className="sidebar-mobile-toggle"
        onClick={() => setMobileOpen((prev) => !prev)}
        aria-label="Mở thanh điều hướng"
      >
        {mobileOpen ? '✕ Đóng menu' : '☰ Danh mục'}
      </button>

      {mobileOpen && (
        <div className="sidebar-backdrop" onClick={() => setMobileOpen(false)} />
      )}

      <aside className={`app-sidebar ${mobileOpen ? 'open' : ''}`}>
        <div className="sidebar-greeting-box">
          <div className="sidebar-avatar">
            {role === 'guest' ? '👋' : (displayName[0] || 'U').toUpperCase()}
          </div>
          <div className="sidebar-greeting-info">
            <div className="sidebar-greeting-text">
              {role === 'guest' ? 'Xin chào bạn' : `Xin chào, ${displayName}`}
            </div>
            <span className={`sidebar-role-badge role-${role}`}>{roleBadgeText}</span>
          </div>
        </div>

        <nav className="sidebar-nav" aria-label="Menu chức năng">
          <div className="sidebar-section-label">CHỨC NĂNG HỆ THỐNG</div>
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `sidebar-nav-btn ${isActive ? 'active' : ''}`
              }
            >
              <span className="sidebar-nav-icon">{item.icon}</span>
              <span className="sidebar-nav-label">{item.label}</span>
              <span className="sidebar-nav-arrow">›</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <button
            type="button"
            className="sidebar-action-btn settings-btn"
            onClick={() => {
              setMobileOpen(false);
              openSettings();
            }}
          >
            <span>⚙️</span>
            <span>Cài đặt giao diện</span>
          </button>

          {role !== 'guest' && (
            <button
              type="button"
              className="sidebar-action-btn logout-btn"
              onClick={handleLogout}
            >
              <span>🚪</span>
              <span>Đăng xuất</span>
            </button>
          )}
        </div>
      </aside>

      <div className="app-main-content">
        <Outlet />
        <footer
          style={{
            marginTop: '24px',
            padding: '12px 4px',
            borderTop: '1px solid var(--border-color)',
            color: 'var(--text-secondary)',
            fontSize: '0.82rem',
            textAlign: 'center',
          }}
        >
          © {new Date().getFullYear()} Hệ thống Quản lý Nhà trọ — Nhóm 3
        </footer>
      </div>

      <SettingsModal />
    </div>
  );
};

export default MainLayout;
