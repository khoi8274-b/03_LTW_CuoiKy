import { createContext, useContext, useState, useEffect, useRef } from 'react';
import {
  saveWallpaperFile,
  loadWallpaperFile,
  clearWallpaperFile,
} from '../utils/wallpaperStore';

const STORAGE_KEY = 'nhatro_display_settings_v1';

export const FONT_OPTIONS = [
  { id: 'system', label: 'Mặc định hệ thống', stack: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif", gf: '' },
  { id: 'be-vietnam', label: 'Be Vietnam Pro (chuẩn tiếng Việt)', stack: "'Be Vietnam Pro', sans-serif", gf: 'Be+Vietnam+Pro:wght@400;500;600;700;800' },
  { id: 'inter', label: 'Inter (Hiện đại)', stack: "'Inter', sans-serif", gf: 'Inter:wght@400;500;600;700;800' },
  { id: 'roboto', label: 'Roboto', stack: "'Roboto', sans-serif", gf: 'Roboto:wght@400;500;700' },
  { id: 'nunito', label: 'Nunito (Bo tròn mềm mại)', stack: "'Nunito', sans-serif", gf: 'Nunito:wght@400;600;700;800' },
  { id: 'merriweather', label: 'Merriweather (Có chân)', stack: "'Merriweather', serif", gf: 'Merriweather:wght@400;700' },
  { id: 'jetbrains', label: 'JetBrains Mono (Kỹ thuật)', stack: "'JetBrains Mono', monospace", gf: 'JetBrains+Mono:wght@400;600;700' },
];

const DEFAULT_SETTINGS = {
  brightness: 100, // 50 -> 130 (%)
  eyeProtectEnabled: false,
  eyeProtectLevel: 35, // 0 -> 100 (%)
  fontSize: 16, // 13 -> 20 (px)
  fontFamily: 'be-vietnam',
  wallpaperType: 'none', // none | url | file
  wallpaperUrl: '',
  wallpaperOverlay: 20, // Giảm mặc định để thấy rõ ảnh nền hơn
  wallpaperBlur: 0, // 0 -> 12 (px)
  cardTransparency: 55, // 0 = đặc hoàn toàn, 100 = tàng hình hoàn toàn
  cardBlur: 4, // 0 -> 16 (px) độ mờ kính của khung thẻ
};

const readStored = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? { ...DEFAULT_SETTINGS, ...JSON.parse(raw) } : DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
};

const SettingsContext = createContext(null);

export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(readStored);
  const [fileWallpaperSrc, setFileWallpaperSrc] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const objectUrlRef = useRef('');

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // bỏ qua nếu trình duyệt chặn storage
    }
  }, [settings]);

  // Đồng bộ biến CSS độ tàng hình & độ mờ kính lên toàn bộ trang
  useEffect(() => {
    const root = document.documentElement;
    const t = Math.max(0, Math.min(100, Number(settings.cardTransparency ?? 55)));
    const opacity = (100 - t) / 100;
    const sidebarOpacity = t >= 95 ? opacity : Math.min(1, opacity + 0.08);
    const tileOpacity = opacity * 0.72;
    const cardBlurPx = Math.max(0, Math.min(16, Number(settings.cardBlur ?? 4)));

    root.style.setProperty('--surface-alpha', opacity.toFixed(2));
    root.style.setProperty('--sidebar-alpha', sidebarOpacity.toFixed(2));
    root.style.setProperty('--tile-alpha', tileOpacity.toFixed(2));
    root.style.setProperty('--glass-blur', `${cardBlurPx}px`);
  }, [settings.cardTransparency, settings.cardBlur]);

  useEffect(() => {
    let cancelled = false;
    if (settings.wallpaperType !== 'file') {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = '';
      }
      setFileWallpaperSrc('');
      return;
    }

    loadWallpaperFile()
      .then((blob) => {
        if (cancelled || !blob) return;
        if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
        const url = URL.createObjectURL(blob);
        objectUrlRef.current = url;
        setFileWallpaperSrc(url);
      })
      .catch(() => setFileWallpaperSrc(''));

    return () => {
      cancelled = true;
    };
  }, [settings.wallpaperType]);

  useEffect(() => {
    document.documentElement.style.fontSize = `${settings.fontSize}px`;
    const fontObj = FONT_OPTIONS.find((f) => f.id === settings.fontFamily) || FONT_OPTIONS[0];
    document.documentElement.style.setProperty('--app-font-family', fontObj.stack);

    const linkId = 'nhatro-dynamic-gfont';
    let link = document.getElementById(linkId);
    if (fontObj.gf) {
      if (!link) {
        link = document.createElement('link');
        link.id = linkId;
        link.rel = 'stylesheet';
        document.head.appendChild(link);
      }
      link.href = `https://fonts.googleapis.com/css2?family=${fontObj.gf}&display=swap`;
    } else if (link) {
      link.remove();
    }
  }, [settings.fontSize, settings.fontFamily]);

  const activeWallpaperSrc =
    settings.wallpaperType === 'file'
      ? fileWallpaperSrc
      : settings.wallpaperType === 'url'
      ? settings.wallpaperUrl.trim()
      : '';

  useEffect(() => {
    document.documentElement.setAttribute(
      'data-has-wallpaper',
      activeWallpaperSrc ? 'true' : 'false'
    );
  }, [activeWallpaperSrc]);

  const updateSetting = (patch) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  };

  const setLocalWallpaperFile = async (file) => {
    await saveWallpaperFile(file);
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    const url = URL.createObjectURL(file);
    objectUrlRef.current = url;
    setFileWallpaperSrc(url);
    setSettings((prev) => ({ ...prev, wallpaperType: 'file', wallpaperUrl: '' }));
  };

  const removeWallpaper = async () => {
    await clearWallpaperFile().catch(() => {});
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = '';
    }
    setFileWallpaperSrc('');
    setSettings((prev) => ({ ...prev, wallpaperType: 'none', wallpaperUrl: '' }));
  };

  const resetAllSettings = async () => {
    await removeWallpaper();
    setSettings(DEFAULT_SETTINGS);
  };

  const brightnessOverlayStyle =
    settings.brightness < 100
      ? { background: `rgba(0, 0, 0, ${((100 - settings.brightness) * 0.0085).toFixed(3)})` }
      : settings.brightness > 100
      ? { background: `rgba(255, 255, 255, ${((settings.brightness - 100) * 0.005).toFixed(3)})` }
      : null;

  const eyeOverlayStyle =
    settings.eyeProtectEnabled && settings.eyeProtectLevel > 0
      ? { background: `rgba(255, 158, 44, ${(settings.eyeProtectLevel * 0.0038).toFixed(3)})` }
      : null;

  return (
    <SettingsContext.Provider
      value={{
        settings,
        activeWallpaperSrc,
        isOpen,
        openSettings: () => setIsOpen(true),
        closeSettings: () => setIsOpen(false),
        updateSetting,
        setLocalWallpaperFile,
        removeWallpaper,
        resetAllSettings,
      }}
    >
      {activeWallpaperSrc && (
        <div className="app-wallpaper-layer" aria-hidden="true">
          <img
            src={activeWallpaperSrc}
            alt=""
            style={{
              filter: `blur(${settings.wallpaperBlur}px)`,
              transform: settings.wallpaperBlur > 0 ? 'scale(1.05)' : 'none',
            }}
          />
          <div
            className="app-wallpaper-tint"
            style={{ '--wp-overlay-alpha': (settings.wallpaperOverlay / 100).toFixed(2) }}
          />
        </div>
      )}

      {children}

      {brightnessOverlayStyle && (
        <div
          className="app-screen-filter"
          style={brightnessOverlayStyle}
          aria-hidden="true"
        />
      )}
      {eyeOverlayStyle && (
        <div
          className="app-screen-filter eye-filter"
          style={eyeOverlayStyle}
          aria-hidden="true"
        />
      )}
    </SettingsContext.Provider>
  );
}

export const useSettings = () => useContext(SettingsContext);