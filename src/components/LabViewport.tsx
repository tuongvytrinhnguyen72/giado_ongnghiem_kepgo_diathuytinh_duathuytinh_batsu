import { useEffect, useRef, useState } from 'react';
import type { EquipmentId } from '../data/equipmentData';
import { LabSceneManager, type ProjectedLabel } from '../three/LabSceneManager';

interface LabViewportProps {
  selectedId: EquipmentId | null;
  demoActiveId: EquipmentId | null;
  showLabels: boolean;
  resetToken: number;
  onSelectEquipment: (id: EquipmentId | null) => void;
  onToggleDemo: () => void;
  onStopDemo: () => void;
  onManualFeedback: (message: string | null) => void;
}

export function LabViewport({
  selectedId,
  demoActiveId,
  showLabels,
  resetToken,
  onSelectEquipment,
  onToggleDemo,
  onStopDemo,
  onManualFeedback,
}: LabViewportProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const managerRef = useRef<LabSceneManager | null>(null);
  const onSelectRef = useRef(onSelectEquipment);
  onSelectRef.current = onSelectEquipment;
  const onToggleDemoRef = useRef(onToggleDemo);
  onToggleDemoRef.current = onToggleDemo;
  const onStopDemoRef = useRef(onStopDemo);
  onStopDemoRef.current = onStopDemo;
  const onManualFeedbackRef = useRef(onManualFeedback);
  onManualFeedbackRef.current = onManualFeedback;

  const [labels, setLabels] = useState<ProjectedLabel[]>([]);
  const [hoveredId, setHoveredId] = useState<EquipmentId | null>(null);
  const [contextLost, setContextLost] = useState(false);

  // Initialize Three.js scene once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const manager = new LabSceneManager(container, {
      onSelectEquipment: (id) => onSelectRef.current(id),
      onHoverEquipment: (id) => setHoveredId(id),
      onLabelsUpdate: (nextLabels) => setLabels(nextLabels),
      onToggleDemo: () => onToggleDemoRef.current(),
      onStopDemo: () => onStopDemoRef.current(),
      onManualFeedback: (msg) => onManualFeedbackRef.current(msg),
      onContextLost: (lost) => setContextLost(lost),
    });
    managerRef.current = manager;

    return () => {
      manager.dispose();
      managerRef.current = null;
    };
  }, []);

  // Sync selected tool camera focus
  useEffect(() => {
    managerRef.current?.selectEquipment(selectedId);
  }, [selectedId]);

  // Sync interactive usage demo
  useEffect(() => {
    managerRef.current?.setDemoActive(demoActiveId);
  }, [demoActiveId]);

  // Sync 3D labels visibility
  useEffect(() => {
    managerRef.current?.setLabelsEnabled(showLabels);
  }, [showLabels]);

  // Handle explicit Reset action
  useEffect(() => {
    if (resetToken > 0) {
      managerRef.current?.resetAll();
    }
  }, [resetToken]);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0b111b]">
      {/* Isolated empty mount container for WebGL canvas */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* 3D Projected Equipment Labels */}
      {showLabels && !contextLost && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden z-10">
          {labels.map((label) => {
            if (!label.visible) return null;
            const isSelected = selectedId === label.id;
            const isHovered = hoveredId === label.id;
            return (
              <button
                key={label.id}
                type="button"
                onClick={() =>
                  selectedId === label.id ? onToggleDemo() : onSelectEquipment(label.id)
                }
                style={{
                  transform: `translate3d(${Math.round(label.x)}px, ${Math.round(label.y)}px, 0) translate(-50%, -100%)`,
                }}
                className={`pointer-events-auto absolute top-0 left-0 flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold tracking-[0.01em] whitespace-nowrap transition-colors duration-150 border shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 ${
                  isSelected
                    ? 'bg-teal-400 text-slate-950 border-teal-300 shadow-lg'
                    : isHovered
                      ? 'bg-[#0f172af5] text-teal-300 border-teal-400/80 shadow-lg'
                      : 'bg-[#0f172aeb] text-slate-100 border-slate-700/90 hover:border-teal-400/80 hover:text-teal-300'
                }`}
              >
                <span className="font-mono-tabular opacity-80">{label.order}.</span>
                <span>{label.shortName}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* WebGL Context Lost Fallback */}
      {contextLost && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#0b111bf2] p-6">
          <div className="max-w-sm rounded-2xl border border-slate-700 bg-slate-900 p-6 text-center shadow-2xl">
            <h2 className="text-base font-semibold text-slate-50">
              Đang khôi phục khung hình 3D
            </h2>
            <p className="mt-2 text-sm text-slate-300">
              Kết nối đồ họa WebGL tạm thời bị gián đoạn. Vui lòng chờ giây lát hoặc tải lại trang.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
