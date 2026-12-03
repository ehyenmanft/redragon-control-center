import React, { useEffect, useState } from 'react';
import { AlertTriangle, Cpu, Download, RefreshCw, Send, Upload } from 'lucide-react';
import { HidInterfaceInfo, Language } from '../types';
import { useT } from '../i18n';

interface HidInspectorViewProps {
  language: Language;
  onEnumerateAll: () => Promise<HidInterfaceInfo[]>;
  onReadFeature: (path: string, reportId: number, length: number) => Promise<number[]>;
  onWriteFeature: (
    path: string,
    data: number[],
    collectionFeatureLen: number,
    unsafeUnlocked: boolean
  ) => Promise<void>;
  onExportJson: () => Promise<string>;
  onImportJson: (json: string) => Promise<void>;
}

export const HidInspectorView: React.FC<HidInspectorViewProps> = ({
  language,
  onEnumerateAll,
  onReadFeature,
  onWriteFeature,
  onExportJson,
  onImportJson,
}) => {
  const t = useT(language);
  const [interfaces, setInterfaces] = useState<HidInterfaceInfo[]>([]);
  const [onlyGaming, setOnlyGaming] = useState(true);
  const [selected, setSelected] = useState<HidInterfaceInfo | null>(null);
  const [reportIdHex, setReportIdHex] = useState('0A');
  const [readLen, setReadLen] = useState(42);
  const [hexDump, setHexDump] = useState('');
  const [hexPayload, setHexPayload] = useState('');
  const [unsafeUnlocked, setUnsafeUnlocked] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  const refresh = async () => {
    const list = await onEnumerateAll();
    setInterfaces(list);
    if (!selected && list.length > 0) {
      const firstFeat = list.find((i) => i.feature_len > 0) ?? list[0];
      setSelected(firstFeat);
      setReadLen(firstFeat.feature_len || 16);
      if (firstFeat.feature_reports[0]) {
        setReportIdHex(firstFeat.feature_reports[0].report_id.toString(16).padStart(2, '0').toUpperCase());
      }
    }
  };

  useEffect(() => {
    void refresh();
  }, []);

  const filtered = onlyGaming
    ? interfaces.filter((i) => [0x04d9, 0x258a, 0x0c45, 0x25a7].includes(i.vid))
    : interfaces;

  const handleRead = async () => {
    if (!selected) return;
    try {
      const rid = parseInt(reportIdHex, 16) || 0;
      const bytes = await onReadFeature(selected.path, rid, readLen);
      setHexDump(bytes.map((b) => b.toString(16).padStart(2, '0').toUpperCase()).join(' '));
      setStatusMsg(`Read ${bytes.length} bytes from RID 0x${rid.toString(16).toUpperCase()}`);
    } catch (e) {
      setStatusMsg(String(e));
    }
  };

  const handleWrite = async () => {
    if (!selected) return;
    try {
      const bytes = hexPayload
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .map((h) => parseInt(h, 16));
      if (bytes.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
        setStatusMsg('Invalid hex byte sequence');
        return;
      }
      await onWriteFeature(selected.path, bytes, selected.feature_len, unsafeUnlocked);
      setStatusMsg(`Sent ${bytes.length} bytes to ${selected.vid.toString(16)}:${selected.pid.toString(16)}`);
    } catch (e) {
      setStatusMsg(String(e));
    }
  };

  const handleExport = async () => {
    const json = await onExportJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'redragon-control-center-backup.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result === 'string') {
        await onImportJson(reader.result);
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2.5">
            <Cpu className="w-5 h-5 text-[#E61E2A]" />
            {t.inspector.title}
          </h2>
          <p className="text-xs text-slate-400 mt-1">{t.inspector.subtitle}</p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setOnlyGaming(!onlyGaming)}
            className="px-3 py-1.5 rounded-xl bg-[#181B27] border border-[#282D40] text-xs font-semibold text-slate-200 cursor-pointer"
          >
            {onlyGaming ? t.inspector.filterRedragon : t.inspector.showAll} ({filtered.length})
          </button>
          <button
            onClick={() => void refresh()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#181B27] border border-[#282D40] text-xs font-semibold text-white cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#E61E2A]" />
            {t.common.rescan}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Interfaces List */}
        <div className="lg:col-span-6 rounded-2xl border border-[#242838] bg-[#12141E] p-4 max-h-96 overflow-y-auto space-y-1.5">
          {filtered.map((inf, idx) => {
            const active = selected?.path === inf.path;
            return (
              <button
                key={`${inf.path}-${idx}`}
                onClick={() => {
                  setSelected(inf);
                  setReadLen(inf.feature_len || 16);
                  if (inf.feature_reports[0]) {
                    setReportIdHex(
                      inf.feature_reports[0].report_id.toString(16).padStart(2, '0').toUpperCase()
                    );
                  }
                }}
                className={`w-full text-left p-2.5 rounded-xl border text-xs transition cursor-pointer ${
                  active
                    ? 'bg-[#E61E2A]/15 border-[#E61E2A] text-white'
                    : 'bg-[#0E1018] border-[#202434] text-slate-300 hover:border-slate-500'
                }`}
              >
                <div className="flex items-center justify-between font-mono">
                  <span className="font-bold">
                    {inf.vid.toString(16).padStart(4, '0').toUpperCase()}:
                    {inf.pid.toString(16).padStart(4, '0').toUpperCase()}
                  </span>
                  <span className="text-[10px] text-sky-400">
                    UP:0x{inf.usage_page.toString(16).padStart(4, '0').toUpperCase()} · FEAT:{inf.feature_len}
                  </span>
                </div>
                <div className="text-[11px] text-slate-400 truncate mt-0.5">
                  {inf.product || inf.manufacturer || 'HID Collection'} · IN:{inf.input_len} OUT:{inf.output_len}
                </div>
              </button>
            );
          })}
        </div>

        {/* Read / Write Panel */}
        <div className="lg:col-span-6 rounded-2xl border border-[#242838] bg-[#12141E] p-5 space-y-4">
          {selected ? (
            <>
              <div className="text-xs font-mono text-slate-400 break-all bg-[#0B0D13] p-2.5 rounded-xl border border-[#1E2231]">
                {selected.path}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">{t.inspector.reportId}</label>
                  <input
                    type="text"
                    value={reportIdHex}
                    onChange={(e) => setReportIdHex(e.target.value.toUpperCase())}
                    className="w-full bg-[#0E1018] border border-[#262B3D] rounded-xl px-3 py-2 text-xs font-mono text-white"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">{t.inspector.length}</label>
                  <input
                    type="number"
                    min={1}
                    max={4096}
                    value={readLen}
                    onChange={(e) => setReadLen(Number(e.target.value) || 16)}
                    className="w-full bg-[#0E1018] border border-[#262B3D] rounded-xl px-3 py-2 text-xs font-mono text-white"
                  />
                </div>
              </div>

              <button
                onClick={() => void handleRead()}
                disabled={selected.feature_len === 0}
                className="w-full py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-xs font-bold text-white cursor-pointer disabled:opacity-40"
              >
                {t.inspector.readReport}
              </button>

              {hexDump && (
                <textarea
                  readOnly
                  value={hexDump}
                  rows={4}
                  className="w-full bg-[#0A0C12] border border-[#222738] rounded-xl p-3 text-[11px] font-mono text-emerald-300"
                />
              )}

              <div className="pt-2 border-t border-[#202434] space-y-2.5">
                <div className="flex items-start gap-2 p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-200">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
                  <span>{t.inspector.writeWarning}</span>
                </div>

                <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={unsafeUnlocked}
                    onChange={(e) => setUnsafeUnlocked(e.target.checked)}
                    className="accent-[#E61E2A]"
                  />
                  {t.inspector.unlockWrite}
                </label>

                <input
                  type="text"
                  value={hexPayload}
                  onChange={(e) => setHexPayload(e.target.value)}
                  placeholder={t.inspector.hexPayload}
                  className="w-full bg-[#0E1018] border border-[#262B3D] rounded-xl px-3 py-2 text-xs font-mono text-white"
                />

                <button
                  onClick={() => void handleWrite()}
                  disabled={!unsafeUnlocked || selected.feature_len === 0}
                  className="w-full py-2 rounded-xl bg-[#E61E2A] hover:bg-[#ff2b37] text-xs font-bold text-white cursor-pointer disabled:opacity-35 inline-flex items-center justify-center gap-2"
                >
                  <Send className="w-3.5 h-3.5" />
                  {t.inspector.writeReport}
                </button>
              </div>

              {statusMsg && <p className="text-xs font-mono text-slate-300">{statusMsg}</p>}
            </>
          ) : (
            <p className="text-xs text-slate-500">{t.inspector.selectInterface}</p>
          )}
        </div>
      </div>

      {/* JSON Backup */}
      <div className="rounded-2xl border border-[#242838] bg-[#12141E] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-bold text-white">{t.inspector.backupTitle}</h3>
          <p className="text-xs text-slate-400 mt-0.5">
            {language === 'es'
              ? 'Exporta o restaura todos tus perfiles de mouse, teclado, macros y reglas automáticas.'
              : 'Export or restore all mouse profiles, keyboard lighting, macros, and auto-profile rules.'}
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => void handleExport()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#191D2A] hover:bg-[#23283A] border border-[#2B3145] text-xs font-semibold text-white cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-emerald-400" />
            {t.common.exportJson}
          </button>
          <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#191D2A] hover:bg-[#23283A] border border-[#2B3145] text-xs font-semibold text-white cursor-pointer">
            <Upload className="w-3.5 h-3.5 text-sky-400" />
            {t.common.importJson}
            <input type="file" accept="application/json" onChange={handleImport} className="hidden" />
          </label>
        </div>
      </div>
    </div>
  );
};
