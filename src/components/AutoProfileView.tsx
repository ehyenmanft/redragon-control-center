import React, { useState } from 'react';
import { Layers, Plus, Search, Trash2 } from 'lucide-react';
import { AutoProfileRule, Language, MouseProfile } from '../types';
import { useT } from '../i18n';

interface AutoProfileViewProps {
  enabled: boolean;
  rules: AutoProfileRule[];
  mouseProfiles: MouseProfile[];
  language: Language;
  onToggleEnabled: (enabled: boolean) => void;
  onChangeRules: (rules: AutoProfileRule[]) => void;
  onListProcesses: () => Promise<string[]>;
}

export const AutoProfileView: React.FC<AutoProfileViewProps> = ({
  enabled,
  rules,
  mouseProfiles,
  language,
  onToggleEnabled,
  onChangeRules,
  onListProcesses,
}) => {
  const t = useT(language);
  const [modalOpen, setModalOpen] = useState(false);
  const [processes, setProcesses] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [pickingForId, setPickingForId] = useState<string | null>(null);

  const openPicker = async (ruleId: string) => {
    setPickingForId(ruleId);
    setSearch('');
    setModalOpen(true);
    const list = await onListProcesses();
    setProcesses(list);
  };

  const addRule = () => {
    const newRule: AutoProfileRule = {
      id: `rule-${Date.now()}`,
      name: `Game Rule ${rules.length + 1}`,
      process_name: 'game.exe',
      mouse_profile: 0,
      enable_game_mode: true,
      enabled: true,
    };
    onChangeRules([...rules, newRule]);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2.5">
            <Layers className="w-5 h-5 text-[#E61E2A]" />
            {t.autoProfiles.title}
          </h2>
          <p className="text-xs text-slate-400 mt-1">{t.autoProfiles.subtitle}</p>
        </div>

        <button
          onClick={addRule}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#E61E2A] hover:bg-[#ff2b37] text-xs font-bold text-white cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          {t.autoProfiles.addRule}
        </button>
      </div>

      {/* Global toggle */}
      <div className="flex items-center justify-between p-4 rounded-2xl border border-[#242838] bg-[#12141E]">
        <span className="text-sm font-semibold text-white">{t.autoProfiles.globalSwitch}</span>
        <button
          onClick={() => onToggleEnabled(!enabled)}
          className={`px-4 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
            enabled ? 'bg-[#E61E2A] text-white' : 'bg-[#212534] text-slate-400'
          }`}
        >
          {enabled ? t.common.enabled : t.common.disabled}
        </button>
      </div>

      {/* Rules list */}
      {rules.length === 0 ? (
        <div className="p-8 rounded-2xl border border-dashed border-[#2A2F42] bg-[#12141E] text-center text-xs text-slate-400">
          {t.autoProfiles.noRules}
        </div>
      ) : (
        <div className="space-y-3">
          {rules.map((r) => (
            <div
              key={r.id}
              className="p-4 rounded-2xl border border-[#242838] bg-[#12141E] grid grid-cols-1 md:grid-cols-12 gap-3 items-center"
            >
              <div className="md:col-span-3">
                <label className="text-[10px] text-slate-500 block mb-1">{t.autoProfiles.ruleName}</label>
                <input
                  type="text"
                  value={r.name}
                  onChange={(e) =>
                    onChangeRules(rules.map((x) => (x.id === r.id ? { ...x, name: e.target.value } : x)))
                  }
                  className="w-full bg-[#0E1018] border border-[#262B3D] rounded-lg px-2.5 py-1.5 text-xs text-white"
                />
              </div>

              <div className="md:col-span-4">
                <label className="text-[10px] text-slate-500 block mb-1">{t.autoProfiles.processExe}</label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={r.process_name}
                    onChange={(e) =>
                      onChangeRules(
                        rules.map((x) => (x.id === r.id ? { ...x, process_name: e.target.value } : x))
                      )
                    }
                    className="flex-1 bg-[#0E1018] border border-[#262B3D] rounded-lg px-2.5 py-1.5 text-xs font-mono text-sky-300"
                  />
                  <button
                    onClick={() => openPicker(r.id)}
                    className="px-2.5 py-1.5 rounded-lg bg-[#1A1E2B] hover:bg-[#23283A] border border-[#2C3246] text-[11px] text-slate-200 cursor-pointer shrink-0"
                  >
                    {t.autoProfiles.pickProcess}
                  </button>
                </div>
              </div>

              <div className="md:col-span-2">
                <label className="text-[10px] text-slate-500 block mb-1">{t.autoProfiles.targetProfile}</label>
                <select
                  value={r.mouse_profile}
                  onChange={(e) =>
                    onChangeRules(
                      rules.map((x) =>
                        x.id === r.id ? { ...x, mouse_profile: Number(e.target.value) } : x
                      )
                    )
                  }
                  className="w-full bg-[#0E1018] border border-[#262B3D] rounded-lg px-2.5 py-1.5 text-xs text-white"
                >
                  {mouseProfiles.map((p, idx) => (
                    <option key={idx} value={idx}>
                      P{idx + 1}: {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-3 flex items-center justify-end gap-2 pt-3 md:pt-0">
                <button
                  onClick={() =>
                    onChangeRules(
                      rules.map((x) =>
                        x.id === r.id ? { ...x, enable_game_mode: !x.enable_game_mode } : x
                      )
                    )
                  }
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                    r.enable_game_mode
                      ? 'bg-[#E61E2A]/20 border-[#E61E2A] text-white'
                      : 'bg-[#171A26] border-[#262B3D] text-slate-400'
                  }`}
                >
                  {t.common.gameMode}
                </button>
                <button
                  onClick={() =>
                    onChangeRules(rules.map((x) => (x.id === r.id ? { ...x, enabled: !x.enabled } : x)))
                  }
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                    r.enabled
                      ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                      : 'bg-[#171A26] border-[#262B3D] text-slate-400'
                  }`}
                >
                  {r.enabled ? 'ON' : 'OFF'}
                </button>
                <button
                  onClick={() => onChangeRules(rules.filter((x) => x.id !== r.id))}
                  className="p-1.5 text-slate-500 hover:text-rose-400 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Process Picker Modal */}
      {modalOpen && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#2C3145] bg-[#131620] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-white">{t.autoProfiles.processModalTitle}</h4>
              <button
                onClick={() => setModalOpen(false)}
                className="text-xs text-slate-400 hover:text-white cursor-pointer"
              >
                {t.common.cancel}
              </button>
            </div>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t.autoProfiles.searchProcess}
                className="w-full bg-[#0C0E14] border border-[#252A3C] rounded-xl pl-9 pr-3 py-2 text-xs text-white"
              />
            </div>
            <div className="max-h-72 overflow-y-auto space-y-1">
              {processes
                .filter((p) => p.toLowerCase().includes(search.toLowerCase()))
                .map((proc) => (
                  <button
                    key={proc}
                    onClick={() => {
                      if (pickingForId) {
                        onChangeRules(
                          rules.map((x) => (x.id === pickingForId ? { ...x, process_name: proc } : x))
                        );
                      }
                      setModalOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 rounded-lg hover:bg-[#1C2030] text-xs font-mono text-slate-200 cursor-pointer"
                  >
                    {proc}
                  </button>
                ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
