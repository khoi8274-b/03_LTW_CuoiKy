import { useState } from 'react';
import { useSettings, FONT_OPTIONS } from '../../context/SettingsContext';
import { useTheme } from '../../context/ThemeContext';
import './SettingsModal.css';

const TRANSPARENCY_PRESETS = [
  { label: 'Đặc', val: 0 },
  { label: 'Vừa', val: 50 },
  { label: 'Kính', val: 75 },
  { label: 'Trong', val: 95 },
];

export default function SettingsModal() {
  const {
    settings,
    activeWallpaperSrc,
    isOpen,
    closeSettings,
    updateSetting,
    setLocalWallpaperFile,
    removeWallpaper,
    resetAllSettings,
  } = useSettings();

  const themeCtx = useTheme?.() || {};
  const isDark = themeCtx.theme === 'dark' || themeCtx.darkMode === true;

  const [urlInput, setUrlInput] = useState(settings.wallpaperUrl || '');
  const [wpMsg, setWpMsg] = useState('');

  if (!isOpen) return null;

  const transparency = settings.cardTransparency ?? 55;

  const setThemeMode = (target) => {
    if ((target === 'dark') !== isDark) {
      if (typeof themeCtx.toggleTheme === 'function') {
        themeCtx.toggleTheme();
      } else {
        document.documentElement.setAttribute('data-theme', target);
      }
    }
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setWpMsg('');

    if (!file.type.startsWith('image/')) {
      setWpMsg('Vui lòng chọn file ảnh (JPG, PNG, WebP) hoặc GIF.');
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setWpMsg('File vượt quá 15MB. Nên chọn ảnh/GIF nhẹ hơn để trình duyệt chạy mượt.');
      return;
    }

    try {
      await setLocalWallpaperFile(file);
      setWpMsg('Đã cài ảnh nền riêng cho thiết bị này!');
    } catch {
      setWpMsg('Không lưu được file vào trình duyệt này.');
    }
  };

  const handleApplyUrl = () => {
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    updateSetting({ wallpaperType: 'url', wallpaperUrl: trimmed });
    setWpMsg('Đã áp dụng ảnh/GIF nền từ đường dẫn!');
  };

  return (
    <div className="st-backdrop" onClick={closeSettings}>
      <div className="st-modal" onClick={(e) => e.stopPropagation()}>
        <div className="st-header">
          <div>
            <h3>⚙️ Cài đặt giao diện cá nhân</h3>
            <p>Chỉ lưu trên trình duyệt của thiết bị này — không ảnh hưởng máy/IP khác</p>
          </div>
          <button type="button" className="st-close" onClick={closeSettings} aria-label="Đóng">
            ✕
          </button>
        </div>

        <div className="st-body">
          {/* 1. Chế độ Sáng / Tối */}
          <div className="st-group">
            <label className="st-label">Chế độ nền</label>
            <div className="st-segmented">
              <button
                type="button"
                className={!isDark ? 'active' : ''}
                onClick={() => setThemeMode('light')}
              >
                ☀️ Sáng
              </button>
              <button
                type="button"
                className={isDark ? 'active' : ''}
                onClick={() => setThemeMode('dark')}
              >
                🌙 Tối
              </button>
            </div>
          </div>

          {/* 2. Độ sáng màn hình */}
          <div className="st-group">
            <div className="st-label-row">
              <label className="st-label" htmlFor="st-brightness">Độ sáng hiển thị</label>
              <span className="st-val">{settings.brightness}%</span>
            </div>
            <input
              id="st-brightness"
              type="range"
              min="50"
              max="130"
              value={settings.brightness}
              onChange={(e) => updateSetting({ brightness: Number(e.target.value) })}
            />
          </div>

          {/* 3. Chế độ bảo vệ mắt */}
          <div className="st-group">
            <div className="st-label-row">
              <label className="st-label">🛡️ Chế độ bảo vệ mắt (lọc ánh sáng xanh)</label>
              <input
                type="checkbox"
                className="st-switch"
                checked={settings.eyeProtectEnabled}
                onChange={(e) => updateSetting({ eyeProtectEnabled: e.target.checked })}
              />
            </div>

            {settings.eyeProtectEnabled && (
              <div className="st-sub">
                <div className="st-label-row">
                  <span>Mức độ bảo vệ mắt (độ ấm)</span>
                  <span className="st-val">{settings.eyeProtectLevel}%</span>
                </div>
                <input
                  type="range"
                  min="5"
                  max="100"
                  value={settings.eyeProtectLevel}
                  onChange={(e) => updateSetting({ eyeProtectLevel: Number(e.target.value) })}
                />
              </div>
            )}
          </div>

          {/* 4. Cỡ chữ & Kiểu chữ */}
          <div className="st-grid-2">
            <div className="st-group">
              <div className="st-label-row">
                <label className="st-label" htmlFor="st-fontsize">Cỡ chữ</label>
                <span className="st-val">{settings.fontSize}px</span>
              </div>
              <input
                id="st-fontsize"
                type="range"
                min="13"
                max="20"
                step="1"
                value={settings.fontSize}
                onChange={(e) => updateSetting({ fontSize: Number(e.target.value) })}
              />
            </div>

            <div className="st-group">
              <label className="st-label" htmlFor="st-fontfamily">Kiểu chữ</label>
              <select
                id="st-fontfamily"
                className="st-select"
                value={settings.fontFamily}
                onChange={(e) => updateSetting({ fontFamily: e.target.value })}
              >
                {FONT_OPTIONS.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* 5. Ảnh / GIF nền & Độ trong suốt */}
          <div className="st-group">
            <label className="st-label">🖼️ Ảnh nền / GIF tùy thích (chỉ máy này thấy)</label>

            <div className="st-wp-actions">
              <label className="st-btn st-btn-upload">
                📁 Chọn Ảnh / GIF từ máy
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  hidden
                  onChange={handleFileChange}
                />
              </label>

              {activeWallpaperSrc && (
                <button
                  type="button"
                  className="st-btn st-btn-danger"
                  onClick={() => {
                    removeWallpaper();
                    setUrlInput('');
                    setWpMsg('Đã gỡ ảnh nền.');
                  }}
                >
                  Xóa nền
                </button>
              )}
            </div>

            <div className="st-url-row">
              <input
                type="url"
                placeholder="Hoặc dán link ảnh / GIF (https://...)"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                className="st-input"
              />
              <button type="button" className="st-btn" onClick={handleApplyUrl}>
                Áp dụng
              </button>
            </div>

            {wpMsg && <p className="st-msg">{wpMsg}</p>}

            {activeWallpaperSrc && (
              <div className="st-sub st-transparency-box">
                <div>
                  <div className="st-label-row">
                    <span>👻 Độ trong suốt thẻ & menu</span>
                    <span className="st-val">{transparency}%</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={transparency}
                    onChange={(e) => updateSetting({ cardTransparency: Number(e.target.value) })}
                  />
                </div>

                <div className="st-presets">
                  {TRANSPARENCY_PRESETS.map((p) => (
                    <button
                      key={p.val}
                      type="button"
                      className={transparency === p.val ? 'active' : ''}
                      onClick={() => updateSetting({ cardTransparency: p.val })}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                <div className="st-grid-2">
                  <div>
                    <div className="st-label-row">
                      <span>Làm mờ kính thẻ</span>
                      <span className="st-val">{settings.cardBlur ?? 4}px</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="16"
                      value={settings.cardBlur ?? 4}
                      onChange={(e) => updateSetting({ cardBlur: Number(e.target.value) })}
                    />
                  </div>
                  <div>
                    <div className="st-label-row">
                      <span>Độ phủ tối nền</span>
                      <span className="st-val">{settings.wallpaperOverlay}%</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="90"
                      value={settings.wallpaperOverlay}
                      onChange={(e) => updateSetting({ wallpaperOverlay: Number(e.target.value) })}
                    />
                  </div>
                </div>

                <div>
                  <div className="st-label-row">
                    <span>Làm mờ ảnh nền</span>
                    <span className="st-val">{settings.wallpaperBlur}px</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="12"
                    value={settings.wallpaperBlur}
                    onChange={(e) => updateSetting({ wallpaperBlur: Number(e.target.value) })}
                  />
                </div>

                <button
                  type="button"
                  className="st-peek-btn"
                  onClick={() =>
                    updateSetting({
                      cardTransparency: 98,
                      cardBlur: 0,
                      wallpaperOverlay: 0,
                      wallpaperBlur: 0,
                    })
                  }
                >
                  👁 Xem trọn ảnh nền
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="st-footer">
          <button
            type="button"
            className="st-btn"
            onClick={() => {
              resetAllSettings();
              setUrlInput('');
              setWpMsg('Đã khôi phục mặc định.');
            }}
          >
            Khôi phục mặc định
          </button>
          <button type="button" className="st-btn st-btn-primary" onClick={closeSettings}>
            Xong
          </button>
        </div>
      </div>
    </div>
  );
}