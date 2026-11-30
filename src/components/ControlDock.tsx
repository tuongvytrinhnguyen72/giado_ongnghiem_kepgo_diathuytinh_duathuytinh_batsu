import { Eye, EyeOff, LayoutGrid, Play, RotateCcw, Square } from 'lucide-react';
import { EQUIPMENT_LIST, EQUIPMENT_MAP, type EquipmentId } from '../data/equipmentData';

interface ControlDockProps {
  selectedId: EquipmentId | null;
  demoActiveId: EquipmentId | null;
  showLabels: boolean;
  onSelectOverview: () => void;
  onSelectTool: (id: EquipmentId) => void;
  onToggleDemo: () => void;
  onToggleLabels: () => void;
  onReset: () => void;
}

export function ControlDock({
  selectedId,
  demoActiveId,
  showLabels,
  onSelectOverview,
  onSelectTool,
  onToggleDemo,
  onToggleLabels,
  onReset,
}: ControlDockProps) {
  const isDemoActive = Boolean(selectedId && demoActiveId === selectedId);
  const selectedInfo = selectedId ? EQUIPMENT_MAP[selectedId] : null;

  return (
    <nav
      aria-label="Thanh điều khiển phòng thí nghiệm 3D"
      className="fixed bottom-3 sm:bottom-4 left-1/2 -translate-x-1/2 z-20 w-[min(1120px,calc(100vw-16px))]"
    >
      <div className="rounded-2xl sm:rounded-full bg-[#0f172af0] border border-slate-700/90 shadow-2xl px-2 py-1.5 sm:px-2.5 sm:py-1.5">
        <div className="flex items-center gap-1 sm:gap-1.5 overflow-x-auto no-scrollbar">
          {/* Overview button */}
          <button
            type="button"
            onClick={onSelectOverview}
            className={`whitespace-nowrap shrink-0 min-h-[40px] px-3 py-1.5 rounded-xl sm:rounded-full text-xs font-semibold tracking-[0.01em] flex items-center gap-1.5 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 ${
              selectedId === null
                ? 'bg-slate-100 text-slate-950 shadow-sm'
                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5 shrink-0" />
            <span>Toàn cảnh 5 dụng cụ</span>
          </button>

          <div aria-hidden="true" className="w-px h-5 bg-slate-700 shrink-0 mx-0.5" />

          {/* 5 Quick Select Tool Buttons */}
          {EQUIPMENT_LIST.map((tool) => {
            const active = selectedId === tool.id;
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => onSelectTool(tool.id)}
                className={`whitespace-nowrap shrink-0 min-h-[40px] px-2.5 sm:px-3 py-1.5 rounded-xl sm:rounded-full text-xs font-medium tracking-[0.01em] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 ${
                  active
                    ? 'bg-teal-400 text-slate-950 font-semibold shadow-sm'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                {tool.shortName}
              </button>
            );
          })}

          <div aria-hidden="true" className="w-px h-5 bg-slate-700 shrink-0 mx-0.5" />

          {/* Demo Action Button */}
          <button
            type="button"
            onClick={onToggleDemo}
            title={
              selectedInfo
                ? selectedInfo.demoActionLabel
                : 'Chọn dụng cụ đầu tiên để xem cách dùng'
            }
            className={`whitespace-nowrap shrink-0 min-h-[40px] px-3 sm:px-3.5 py-1.5 rounded-xl sm:rounded-full text-xs font-semibold tracking-[0.01em] flex items-center gap-1.5 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 ${
              isDemoActive
                ? 'bg-amber-400 text-slate-950 hover:bg-amber-300 shadow-sm'
                : 'bg-sky-400 text-slate-950 hover:bg-sky-300 shadow-sm'
            }`}
          >
            {isDemoActive ? (
              <>
                <Square className="w-3.5 h-3.5 fill-current shrink-0" />
                <span>Dừng cách dùng</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-current shrink-0" />
                <span>Xem cách dùng</span>
              </>
            )}
          </button>

          {/* Toggle 3D Labels */}
          <button
            type="button"
            onClick={onToggleLabels}
            aria-pressed={showLabels}
            className={`whitespace-nowrap shrink-0 min-h-[40px] px-2.5 sm:px-3 py-1.5 rounded-xl sm:rounded-full text-xs font-medium tracking-[0.01em] flex items-center gap-1.5 border transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 ${
              showLabels
                ? 'border-slate-600 bg-slate-800 text-white'
                : 'border-transparent text-slate-400 hover:bg-slate-800 hover:text-white'
            }`}
          >
            {showLabels ? (
              <Eye className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <EyeOff className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>Nhãn tên 3D</span>
          </button>

          {/* Reset Button */}
          <button
            type="button"
            onClick={onReset}
            className="whitespace-nowrap shrink-0 min-h-[40px] px-2.5 sm:px-3 py-1.5 rounded-xl sm:rounded-full text-xs font-medium tracking-[0.01em] text-slate-300 hover:bg-slate-800 hover:text-white flex items-center gap-1.5 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400"
          >
            <RotateCcw className="w-3.5 h-3.5 shrink-0" />
            <span>Đặt lại</span>
          </button>
        </div>
      </div>
    </nav>
  );
}
