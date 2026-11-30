import { ChevronDown, ChevronUp, MousePointerClick, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { EQUIPMENT_MAP, type EquipmentId } from '../data/equipmentData';

interface InfoCardProps {
  selectedId: EquipmentId | null;
  demoActiveId: EquipmentId | null;
  manualFeedback: string | null;
}

export function InfoCard({ selectedId, demoActiveId, manualFeedback }: InfoCardProps) {
  const [collapsed, setCollapsed] = useState(false);

  const info = selectedId ? EQUIPMENT_MAP[selectedId] : null;
  const isDemoRunning = Boolean(selectedId && demoActiveId === selectedId);

  return (
    <aside
      aria-label="Thông tin dụng cụ thí nghiệm"
      className="fixed top-3 left-3 sm:top-4 sm:left-4 z-20 w-[calc(100vw-24px)] max-w-[336px] sm:max-w-[360px] rounded-2xl bg-[#0f172aee] border border-slate-700/90 shadow-2xl text-slate-100 transition-all duration-200"
    >
      {/* Card Header */}
      <div className="flex items-center justify-between gap-3 px-4 py-3">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[11px] font-medium tracking-[0.01em] text-slate-400 whitespace-nowrap truncate">
            <span>Khoa học Tự nhiên</span>
            <span aria-hidden="true">·</span>
            <span>Hình 1.5</span>
          </div>
          <h1 className="mt-0.5 text-sm sm:text-base font-bold tracking-tight text-white truncate">
            {info ? `0${info.order}. ${info.name}` : '5 Dụng Cụ Hỗ Trợ Thí Nghiệm'}
          </h1>
        </div>

        <button
          type="button"
          onClick={() => setCollapsed((prev) => !prev)}
          aria-expanded={!collapsed}
          aria-label={collapsed ? 'Mở rộng bảng thông tin' : 'Thu gọn bảng thông tin'}
          className="shrink-0 flex items-center justify-center w-9 h-9 rounded-xl border border-slate-700 bg-slate-800/80 text-slate-300 hover:bg-slate-700 hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400"
        >
          {collapsed ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
        </button>
      </div>

      {/* Collapsible Content */}
      {!collapsed && (
        <div className="px-4 pb-3.5 pt-0.5 border-t border-slate-800 space-y-2.5 text-xs sm:text-[13px] leading-relaxed tracking-[0.01em]">
          {info ? (
            <>
              <div className="pt-2 flex flex-wrap items-baseline gap-x-1.5 text-slate-200">
                <span className="font-semibold text-white">Chất liệu:</span>
                <span>{info.material}</span>
              </div>

              <div className="text-slate-300">
                <span className="font-semibold text-white">Công dụng: </span>
                <span>{info.usage}</span>
              </div>

              <div className="rounded-xl border border-teal-500/40 bg-teal-950/60 px-3 py-2 text-teal-100 flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-teal-400 shrink-0 mt-0.5" />
                <p className="text-xs leading-snug m-0">{info.safetyNote}</p>
              </div>

              {isDemoRunning ? (
                <div className="rounded-xl border border-sky-400/40 bg-sky-950/70 px-3 py-2 text-sky-100 text-xs leading-snug font-medium">
                  {info.demoActiveHint}
                </div>
              ) : (
                <div className="rounded-xl border border-amber-400/35 bg-slate-900/90 px-3 py-2 text-slate-100 flex items-start gap-2">
                  <MousePointerClick className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                  <p className="text-xs leading-snug m-0">
                    {manualFeedback ?? info.mouseHint}
                  </p>
                </div>
              )}
            </>
          ) : (
            <div className="pt-2 space-y-1.5 text-slate-300">
              <p className="m-0">
                Nhấp vào dụng cụ để phóng cận cảnh, hoặc bấm giữ kéo trực tiếp dụng cụ di chuyển trên mặt bàn.
              </p>
              <p className="m-0 text-slate-400 text-xs">
                Kéo nền để xoay 360° · Cuộn chuột để thu phóng · Nhấp đúp nền để quay về toàn cảnh.
              </p>
            </div>
          )}
        </div>
      )}
    </aside>
  );
}
