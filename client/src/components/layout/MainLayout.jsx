import { useState, useEffect } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useSettings } from '../../context/SettingsContext';
import SettingsModal from '../settings/SettingsModal';
import LiveClock from '../common/LiveClock';
import {
  RentoLogoMark,
  IconHome,
  IconDashboard,
  IconBuilding,
  IconFileText,
  IconReceipt,
  IconWrench,
  IconPhone,
  IconUser,
  IconKey,
  IconLogin,
  IconUserPlus,
  IconSettings,
  IconLogout,
  IconChevronRight,
  IconMenu,
  IconX,
} from '../common/Icons';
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
          { to: '/landlord/dashboard', label: 'Thống kê', Icon: IconDashboard },
          { to: '/landlord/rooms', label: 'Dãy & Phòng', Icon: IconBuilding },
          { to: '/landlord/contracts', label: 'Hợp đồng', Icon: IconFileText },
          { to: '/landlord/invoices', label: 'Hóa đơn', Icon: IconReceipt },
          { to: '/maintenances', label: 'Sửa chữa', Icon: IconWrench },
          { to: '/landlord/contacts', label: 'Khách liên hệ', Icon: IconPhone },
          { to: '/profile', label: 'Thông tin cá nhân', Icon: IconUser },
        ]
      : role === 'tenant'
      ? [
          { to: '/tenant/my-room', label: 'Phòng của tôi', Icon: IconKey },
          { to: '/tenant/rooms', label: 'Phòng trống', Icon: IconHome },
          { to: '/tenant/invoices', label: 'Hóa đơn', Icon: IconReceipt },
          { to: '/maintenances', label: 'Sửa chữa', Icon: IconWrench },
          { to: '/profile', label: 'Thông tin cá nhân', Icon: IconUser },
        ]
      : [
          { to: '/', label: 'Phòng trống', Icon: IconHome, end: true },
          { to: '/login', label: 'Đăng nhập', Icon: IconLogin },
          { to: '/register', label: 'Đăng ký', Icon: IconUserPlus },
        ];

  const roleBadgeText =
    role === 'landlord' ? 'Chủ trọ' : role === 'tenant' ? 'Người thuê' : 'Khách tham quan';

  return (
    <div className="app-shell">
      {mobileOpen && (
        <div className="sidebar-backdrop" onClick={() => setMobileOpen(false)} />
      )}

      <aside className={`app-sidebar ${mobileOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <div className="sidebar-brand-mark">
            <RentoLogoMark size={20} />
          </div>
          <div className="sidebar-brand-text">
            <span className="sidebar-brand-name">DentoDemo</span>
            <span className="sidebar-brand-sub">Quản lý nhà trọ</span>
          </div>
        </div>

        <div className="sidebar-greeting-box">
          <div className="sidebar-avatar">
            {role === 'guest' ? <IconUser size={18} /> : (displayName[0] || 'U').toUpperCase()}
          </div>
          <div className="sidebar-greeting-info">
            <div
              className="sidebar-greeting-text"
              title={role === 'guest' ? 'Xin chào bạn' : `Xin chào, ${displayName}`}
            >
              {role === 'guest' ? 'Xin chào bạn' : displayName}
            </div>
            <span className={`sidebar-role-badge role-${role}`}>{roleBadgeText}</span>
          </div>
        </div>

        <nav className="sidebar-nav" aria-label="Menu chức năng">
          <div className="sidebar-section-label">CHỨC NĂNG HỆ THỐNG</div>
          {navItems.map(({ to, label, Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `sidebar-nav-btn ${isActive ? 'active' : ''}`
              }
            >
              <span className="sidebar-nav-icon">
                <Icon size={18} />
              </span>
              <span className="sidebar-nav-label">{label}</span>
              <span className="sidebar-nav-arrow">
                <IconChevronRight size={15} />
              </span>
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
            <IconSettings size={17} />
            <span>Cài đặt giao diện</span>
          </button>

          {role !== 'guest' && (
            <button
              type="button"
              className="sidebar-action-btn logout-btn"
              onClick={handleLogout}
            >
              <IconLogout size={17} />
              <span>Đăng xuất</span>
            </button>
          )}
        </div>
      </aside>

      <div className="app-main-content">
        <header className="app-topbar">
          <div className="app-topbar-left">
            <button
              type="button"
              className="sidebar-mobile-toggle"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label="Mở thanh điều hướng"
            >
              {mobileOpen ? <IconX size={18} /> : <IconMenu size={18} />}
              <span>{mobileOpen ? 'Đóng menu' : 'Danh mục'}</span>
            </button>
          </div>
          <div className="app-topbar-right">
            <LiveClock />
          </div>
        </header>

        <div className="app-page-body">
          <Outlet />
        </div>

        <footer className="app-footer">
          © {new Date().getFullYear()} DentoDemo — Hệ thống Quản lý Nhà trọ Thông minh
        </footer>
      </div>

      <SettingsModal />
    </div>
  );
};

export default MainLayout;
