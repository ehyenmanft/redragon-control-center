import React from 'react';
import { Globe, Info, Settings } from 'lucide-react';
import { AppSettings, KnownDeviceSpec } from '../types';
import { useT } from '../i18n';

interface SettingsViewProps {
  settings: AppSettings;
  catalog: KnownDeviceSpec[];
  onChangeSettings: (s: AppSettings) => void;
  onToggleAutostart: (enabled: boolean) => void;
  onToggleWidget: (enabled: boolean) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  catalog,
  onChangeSettings,
  onToggleAutostart,
  onToggleWidget,
}) => {
  const t = useT(settings.language);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-white flex items-center gap-2.5">
          <Settings className="w-5 h-5 text-[#E61E2A]" />
          {t.settings.title}
        </h2>
      </div>

      {/* General Options */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl border border-[#242838] bg-[#12141E] space-y-2">
          <label className="text-xs font-bold text-white flex items-center gap-2">
            <Globe className="w-4 h-4 text-sky-400" />
            {t.settings.language}
          </label>
          <div className="flex gap-2 pt-1">
            {(['es', 'en'] as const).map((lang) => (
              <button
                key={lang}
                onClick={() => onChangeSettings({ ...settings, language: lang })}
                className={`flex-1 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                  settings.language === lang
                    ? 'bg-[#E61E2A] border-[#FF4D58] text-white'
                    : 'bg-[#171B28] border-[#262B3D] text-slate-300'
                }`}
              >
                {lang === 'es' ? 'Español' : 'English'}
              </button>
            ))}
          </div>
        </div>

        <button
          onClick={() => onToggleAutostart(!settings.start_with_windows)}
          className="p-4 rounded-2xl border border-[#242838] bg-[#12141E] flex items-center justify-between text-left cursor-pointer"
        >
          <span className="text-xs font-semibold text-white pr-3">{t.settings.autostart}</span>
          <span
            className={`px-3 py-1 rounded-full text-[11px] font-bold shrink-0 ${
              settings.start_with_windows ? 'bg-[#E61E2A] text-white' : 'bg-[#212534] text-slate-400'
            }`}
          >
            {settings.start_with_windows ? 'ON' : 'OFF'}
          </span>
        </button>

        <button
          onClick={() =>
            onChangeSettings({ ...settings, minimize_to_tray: !settings.minimize_to_tray })
          }
          className="p-4 rounded-2xl border border-[#242838] bg-[#12141E] flex items-center justify-between text-left cursor-pointer"
        >
          <span className="text-xs font-semibold text-white pr-3">{t.settings.minimizeToTray}</span>
          <span
            className={`px-3 py-1 rounded-full text-[11px] font-bold shrink-0 ${
              settings.minimize_to_tray ? 'bg-[#E61E2A] text-white' : 'bg-[#212534] text-slate-400'
            }`}
          >
            {settings.minimize_to_tray ? 'ON' : 'OFF'}
          </span>
        </button>

        <button
          onClick={() => onToggleWidget(!settings.floating_widget_enabled)}
          className="p-4 rounded-2xl border border-[#242838] bg-[#12141E] flex items-center justify-between text-left cursor-pointer"
        >
          <span className="text-xs font-semibold text-white pr-3">{t.settings.floatingWidget}</span>
          <span
            className={`px-3 py-1 rounded-full text-[11px] font-bold shrink-0 ${
              settings.floating_widget_enabled ? 'bg-sky-500 text-white' : 'bg-[#212534] text-slate-400'
            }`}
          >
            {settings.floating_widget_enabled ? 'ON' : 'OFF'}
          </span>
        </button>
      </div>

      {/* Supported Catalog */}
      <div className="rounded-2xl border border-[#242838] bg-[#12141E] p-5 space-y-3">
        <h3 className="text-sm font-bold text-white">
          {t.settings.catalogTitle} ({catalog.length})
        </h3>
        <div className="max-h-72 overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-2.5 pr-1">
          {catalog.map((item) => (
            <div
              key={`${item.vid}-${item.pid}`}
              className="p-3 rounded-xl bg-[#0E1018] border border-[#202434] flex items-start justify-between gap-3"
            >
              <div>
                <div className="text-xs font-bold text-white">{item.model_name}</div>
                <div className="text-[11px] text-slate-400 mt-0.5">{item.notes}</div>
              </div>
              <span className="px-2 py-0.5 rounded-md bg-[#181C29] border border-[#282E42] text-[10px] font-mono text-sky-300 shrink-0">
                {item.vid.toString(16).padStart(4, '0').toUpperCase()}:
                {item.pid.toString(16).padStart(4, '0').toUpperCase()}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* About */}
      <div className="rounded-2xl border border-[#242838] bg-[#12141E] p-5 flex items-start gap-3">
        <Info className="w-5 h-5 text-[#E61E2A] shrink-0 mt-0.5" />
        <div>
          <h4 className="text-sm font-bold text-white">{t.settings.aboutTitle}</h4>
          <p className="text-xs text-slate-400 mt-1 leading-relaxed">{t.settings.aboutDesc}</p>
        </div>
      </div>
    </div>
  );
};
