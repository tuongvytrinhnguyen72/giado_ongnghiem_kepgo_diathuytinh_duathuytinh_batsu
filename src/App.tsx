/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useState } from 'react';
import { ControlDock } from './components/ControlDock';
import { InfoCard } from './components/InfoCard';
import { LabViewport } from './components/LabViewport';
import { EQUIPMENT_LIST, type EquipmentId } from './data/equipmentData';

export default function App() {
  const [selectedId, setSelectedId] = useState<EquipmentId | null>(null);
  const [demoActiveId, setDemoActiveId] = useState<EquipmentId | null>(null);
  const [manualFeedback, setManualFeedback] = useState<string | null>(null);
  const [showLabels, setShowLabels] = useState<boolean>(true);
  const [resetToken, setResetToken] = useState<number>(0);

  const handleSelectOverview = useCallback(() => {
    setDemoActiveId(null);
    setManualFeedback(null);
    setSelectedId(null);
  }, []);

  const handleSelectEquipment = useCallback((id: EquipmentId | null) => {
    setDemoActiveId((prev) => (prev === id ? prev : null));
    setManualFeedback(null);
    setSelectedId(id);
  }, []);

  const handleStopDemo = useCallback(() => {
    setDemoActiveId(null);
  }, []);

  const handleToggleDemo = useCallback(() => {
    setManualFeedback(null);
    if (!selectedId) {
      // If in overview, focus the first tool and start its demonstration immediately
      const firstId = EQUIPMENT_LIST[0].id;
      setSelectedId(firstId);
      setDemoActiveId(firstId);
      return;
    }
    setDemoActiveId((prev) => (prev === selectedId ? null : selectedId));
  }, [selectedId]);

  const handleToggleLabels = useCallback(() => {
    setShowLabels((prev) => !prev);
  }, []);

  const handleReset = useCallback(() => {
    setDemoActiveId(null);
    setManualFeedback(null);
    setSelectedId(null);
    setShowLabels(true);
    setResetToken((n) => n + 1);
  }, []);

  return (
    <main className="relative w-screen h-dvh overflow-hidden bg-[#0b111b]">
      <LabViewport
        selectedId={selectedId}
        demoActiveId={demoActiveId}
        showLabels={showLabels}
        resetToken={resetToken}
        onSelectEquipment={handleSelectEquipment}
        onToggleDemo={handleToggleDemo}
        onStopDemo={handleStopDemo}
        onManualFeedback={setManualFeedback}
      />

      <InfoCard
        selectedId={selectedId}
        demoActiveId={demoActiveId}
        manualFeedback={manualFeedback}
      />

      <ControlDock
        selectedId={selectedId}
        demoActiveId={demoActiveId}
        showLabels={showLabels}
        onSelectOverview={handleSelectOverview}
        onSelectTool={handleSelectEquipment}
        onToggleDemo={handleToggleDemo}
        onToggleLabels={handleToggleLabels}
        onReset={handleReset}
      />
    </main>
  );
}
