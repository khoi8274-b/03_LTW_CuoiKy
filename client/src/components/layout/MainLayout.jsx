import { useState, useEffect, useRef } from 'react';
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
  IconMenu,
  IconX,
} from '../common/Icons';
import './MainLayout.css';

const NAV_STORAGE_KEY = 'dentodemo_topbar_nav_open';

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

const readInitialNavOpen = () => {
  try {
    const saved = localStorage.getItem(NAV_STORAGE_KEY);
    if (saved === 'true') return true;
    if (saved === 'false') return false;
  } catch {
    // ignore storage errors
  }
  return typeof window !== 'undefined' ? window.innerWidth > 860 : true;
};

const ChevronVertical = ({ up = false }) => (
  <svg
    width="15"
    height="15"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    style={{
      transform: up ? 'rotate(180deg)' : 'rotate(0deg)',
      transition: 'transform 0.22s ease',
    }}
  >
    <path d="m6 9 6 6 6-6" />
  </svg>
);

const MainLayout = () => {
  const { user, logout } = useAuth();
  const themeCtx = useTheme?.() || {};
  const { openSettings } = useSettings();
  const navigate = useNavigate();

  const [navOpen, setNavOpen] = useState(readInitialNavOpen);
  const [freshUser, setFreshUser] = useState(null);
  const dragStartYRef = useRef(null);
  const didDragRef = useRef(false);

  useEffect(() => {
    const onUpdated = () => setFreshUser(readStoredUser());
    window.addEventListener('auth-user-updated', onUpdated);
    return () => window.removeEventListener('auth-user-updated', onUpdated);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(NAV_STORAGE_KEY, String(navOpen));
    } catch {
      // ignore storage errors
    }
  }, [navOpen]);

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
    if (window.innerWidth <= 860) setNavOpen(false);
    navigate('/');
  };

  const handleNavClick = () => {
    if (window.innerWidth <= 860) {
      setNavOpen(false);
    }
  };

  const handleHandlePointerDown = (e) => {
    dragStartYRef.current = e.clientY;
    didDragRef.current = false;
  };

  const handleHandlePointerUp = (e) => {
    if (dragStartYRef.current === null) return;
    const deltaY = e.clientY - dragStartYRef.current;
    dragStartYRef.current = null;

    if (deltaY > 18) {
      didDragRef.current = true;
      setNavOpen(true);
    } else if (deltaY < -18) {
      didDragRef.current = true;
      setNavOpen(false);
    }
  };

  const handleHandleClick = () => {
    if (didDragRef.current) {
      didDragRef.current = false;
      return;
    }
    setNavOpen((prev) => !prev);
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
      <div className="app-top-dock">
        <header className="app-topbar">
          <div className="app-topbar-inner">
            <div className="app-topbar-left">
              <NavLink to="/" className="topbar-brand">
                <span className="sidebar-brand-mark">
                  <RentoLogoMark size={19} />
                </span>
                <span className="topbar-brand-text">
                  <span className="sidebar-brand-name">DentoDemo</span>
                  <span className="sidebar-brand-sub">Quản lý nhà trọ</span>
                </span>
              </NavLink>

              <button
                type="button"
                className={`topbar-nav-toggle ${navOpen ? 'open' : ''}`}
                onClick={() => setNavOpen((prev) => !prev)}
                aria-expanded={navOpen}
                aria-controls="main-collapsible-nav"
              >
                {navOpen ? <IconX size={16} /> : <IconMenu size={16} />}
                <span>{navOpen ? 'Thu gọn tác vụ' : 'Mở thanh tác vụ'}</span>
                <ChevronVertical up={navOpen} />
              </button>
            </div>

            <div className="app-topbar-right">
              <LiveClock />

              <div className="topbar-user-chip" title={role === 'guest' ? 'Khách tham quan' : displayName}>
                <span className="topbar-user-avatar">
                  {role === 'guest' ? <IconUser size={14} /> : (displayName[0] || 'U').toUpperCase()}
                </span>
                <span className="topbar-user-meta">
                  <span className="topbar-user-name">
                    {role === 'guest' ? 'Khách' : displayName}
                  </span>
                  <span className={`topbar-role-pill role-${role}`}>{roleBadgeText}</span>
                </span>
              </div>

              <button
                type="button"
                className="topbar-icon-btn"
                onClick={openSettings}
                aria-label="Cài đặt giao diện"
                title="Cài đặt giao diện"
              >
                <IconSettings size={17} />
              </button>

              {role !== 'guest' && (
                <button
                  type="button"
                  className="topbar-icon-btn topbar-logout-btn"
                  onClick={handleLogout}
                  aria-label="Đăng xuất"
                  title="Đăng xuất"
                >
                  <IconLogout size={17} />
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Thanh tác vụ có thể kéo/bấm mở rộng & thu gọn */}
        <div
          id="main-collapsible-nav"
          className={`topbar-drawer ${navOpen ? 'open' : ''}`}
          aria-hidden={!navOpen}
        >
          <div className="topbar-drawer-inner">
            <nav className="topbar-nav-list" aria-label="Menu chức năng">
              {navItems.map(({ to, label, Icon, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  tabIndex={navOpen ? 0 : -1}
                  onClick={handleNavClick}
                  className={({ isActive }) =>
                    `topbar-nav-item ${isActive ? 'active' : ''}`
                  }
                >
                  <Icon size={16} />
                  <span>{label}</span>
                </NavLink>
              ))}
            </nav>

            <div className="topbar-drawer-actions">
              <button
                type="button"
                className="topbar-drawer-btn"
                tabIndex={navOpen ? 0 : -1}
                onClick={openSettings}
              >
                <IconSettings size={15} />
                <span>Giao diện</span>
              </button>
              {role !== 'guest' && (
                <button
                  type="button"
                  className="topbar-drawer-btn danger"
                  tabIndex={navOpen ? 0 : -1}
                  onClick={handleLogout}
                >
                  <IconLogout size={15} />
                  <span>Đăng xuất</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Nút tay cầm kéo / bấm ở mép dưới để mở ra & thu gọn */}
        <div className="topbar-pull-wrap">
          <button
            type="button"
            className="topbar-pull-handle"
            onClick={handleHandleClick}
            onPointerDown={handleHandlePointerDown}
            onPointerUp={handleHandlePointerUp}
            aria-expanded={navOpen}
            aria-controls="main-collapsible-nav"
            title={navOpen ? 'Bấm hoặc kéo lên để thu gọn thanh tác vụ' : 'Bấm hoặc kéo xuống để xem thanh tác vụ'}
          >
            <span className="topbar-pull-grip" aria-hidden="true" />
            <ChevronVertical up={navOpen} />
            <span>{navOpen ? 'Thu gọn menu' : 'Kéo / bấm mở menu'}</span>
          </button>
        </div>
      </div>

      <main className="app-main-content">
        <div className="app-page-body">
          <Outlet />
        </div>

        <footer className="app-footer">
          © {new Date().getFullYear()} DentoDemo — Hệ thống Quản lý Nhà trọ Thông minh
        </footer>
      </main>

      <SettingsModal />
    </div>
  );
};

export default MainLayout;
