import React from 'react';
import {
  Activity,
  Cpu,
  Gamepad2,
  Home,
  Keyboard,
  Layers,
  Mouse,
  Palette,
  PictureInPicture2,
  RefreshCw,
  Settings,
  ShieldCheck,
} from 'lucide-react';
import { DetectedDevice, GameModeConfig, Language, NavTab } from '../types';
import { useT } from '../i18n';

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  devices: DetectedDevice[];
  scanning: boolean;
  onRescan: () => void;
  language: Language;
  onToggleLanguage: () => void;
  gameMode: GameModeConfig;
  onToggleGameMode: () => void;
  widgetEnabled: boolean;
  onToggleWidget: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  devices,
  scanning,
  onRescan,
  language,
  onToggleLanguage,
  gameMode,
  onToggleGameMode,
  widgetEnabled,
  onToggleWidget,
}) => {
  const t = useT(language);

  const navItems: { id: NavTab; label: string; icon: React.ReactNode }[] = [
    { id: 'dashboard', label: t.nav.dashboard, icon: <Home className="w-4 h-4" /> },
    { id: 'mouse', label: t.nav.mouse, icon: <Mouse className="w-4 h-4" /> },
    { id: 'keyboard', label: t.nav.keyboard, icon: <Keyboard className="w-4 h-4" /> },
    { id: 'rgb', label: t.nav.rgb, icon: <Palette className="w-4 h-4" /> },
    { id: 'macros', label: t.nav.macros, icon: <Gamepad2 className="w-4 h-4" /> },
    { id: 'autoprofiles', label: t.nav.autoprofiles, icon: <Layers className="w-4 h-4" /> },
    { id: 'inspector', label: t.nav.inspector, icon: <Cpu className="w-4 h-4" /> },
    { id: 'settings', label: t.nav.settings, icon: <Settings className="w-4 h-4" /> },
  ];

  return (
    <aside className="w-68 shrink-0 bg-[#101219] border-r border-[#222636] flex flex-col h-screen select-none">
      {/* Brand Header */}
      <div className="p-5 border-b border-[#222636] flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#E61E2A] to-[#8F0E16] flex items-center justify-center shadow-[0_0_20px_rgba(230,30,42,0.45)] shrink-0">
          <span className="font-black text-white text-lg tracking-tighter">R</span>
        </div>
        <div className="min-w-0">
          <h1 className="text-sm font-bold text-white tracking-wide truncate">REDRAGON</h1>
          <p className="text-[11px] text-slate-400 truncate">{t.appSubtitle}</p>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {navItems.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onSelectTab(item.id)}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all cursor-pointer ${
                active
                  ? 'bg-[#E61E2A]/15 text-white border border-[#E61E2A]/40 shadow-[inset_0_0_12px_rgba(230,30,42,0.18)]'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-[#181B26] border border-transparent'
              }`}
            >
              <span className={active ? 'text-[#E61E2A]' : 'text-slate-400'}>{item.icon}</span>
              <span className="truncate">{item.label}</span>
              {active && <span className="ml-auto w-1.5 h-1.5 rounded-full bg-[#E61E2A]" />}
            </button>
          );
        })}

        {/* Connected Hardware Summary */}
        <div className="pt-5">
          <div className="px-2 pb-2 flex items-center justify-between">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Hardware ({devices.length})
            </span>
            <button
              onClick={onRescan}
              disabled={scanning}
              title={t.common.rescan}
              className="text-slate-400 hover:text-white p-1 rounded-md hover:bg-[#1B1E2B] transition cursor-pointer disabled:opacity-40"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${scanning ? 'animate-spin text-[#E61E2A]' : ''}`} />
            </button>
          </div>

          <div className="space-y-2">
            {devices.length === 0 ? (
              <div className="px-3 py-2.5 rounded-xl bg-[#141722] border border-[#222636] text-xs text-slate-500">
                {t.common.disconnected}
              </div>
            ) : (
              devices.map((d) => (
                <button
                  key={d.id}
                  onClick={() =>
                    onSelectTab(d.category === 'mouse' ? 'mouse' : d.category === 'keyboard' ? 'keyboard' : 'inspector')
                  }
                  className="w-full text-left px-3 py-2 rounded-xl bg-[#151824] hover:bg-[#1B1F2E] border border-[#242838] transition cursor-pointer group"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {d.category === 'mouse' ? (
                        <Mouse className="w-3.5 h-3.5 text-[#E61E2A] shrink-0" />
                      ) : d.category === 'keyboard' ? (
                        <Keyboard className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                      ) : (
                        <Activity className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      )}
                      <span className="text-xs font-medium text-slate-200 truncate group-hover:text-white">
                        {d.model_name}
                      </span>
                    </div>
                    <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399] shrink-0" />
                  </div>
                  <div className="mt-1 flex items-center justify-between text-[10px] text-slate-500 font-mono">
                    <span>
                      {d.vid_hex}:{d.pid_hex}
                    </span>
                    <span className="uppercase">{d.protocol.replace('_', ' ')}</span>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      </nav>

      {/* Bottom Controls: Game Mode + Language */}
      <div className="p-3.5 border-t border-[#222636] space-y-2.5 bg-[#0D0F16]">
        <button
          onClick={onToggleGameMode}
          className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
            gameMode.enabled
              ? 'bg-[#E61E2A]/20 border-[#E61E2A]/60 text-white shadow-[0_0_15px_rgba(230,30,42,0.25)]'
              : 'bg-[#161925] border-[#252A3B] text-slate-400 hover:text-white'
          }`}
        >
          <span className="flex items-center gap-2">
            <ShieldCheck className={`w-4 h-4 ${gameMode.enabled ? 'text-[#E61E2A]' : 'text-slate-500'}`} />
            {t.common.gameMode}
          </span>
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] ${
              gameMode.enabled ? 'bg-[#E61E2A] text-white' : 'bg-[#222636] text-slate-400'
            }`}
          >
            {gameMode.enabled ? 'ON' : 'OFF'}
          </span>
        </button>

        <button
          onClick={onToggleWidget}
          className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
            widgetEnabled
              ? 'bg-sky-500/15 border-sky-500/45 text-white'
              : 'bg-[#161925] border-[#252A3B] text-slate-400 hover:text-white'
          }`}
        >
          <span className="flex items-center gap-2">
            <PictureInPicture2 className={`w-4 h-4 ${widgetEnabled ? 'text-sky-400' : 'text-slate-500'}`} />
            {t.widget.toggle}
          </span>
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] ${
              widgetEnabled ? 'bg-sky-500 text-white' : 'bg-[#222636] text-slate-400'
            }`}
          >
            {widgetEnabled ? 'ON' : 'OFF'}
          </span>
        </button>

        <div className="flex items-center justify-between px-1">
          <span className="text-[11px] text-slate-500">v1.0.0</span>
          <button
            onClick={onToggleLanguage}
            className="px-2.5 py-1 rounded-lg bg-[#181B26] hover:bg-[#222636] border border-[#282D3F] text-[11px] font-semibold text-slate-200 transition cursor-pointer"
          >
            {language === 'es' ? '🇪🇸 ES / EN' : '🇺🇸 EN / ES'}
          </button>
        </div>
      </div>
    </aside>
  );
};
