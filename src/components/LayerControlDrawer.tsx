'use client';

import React, { useEffect, useState } from 'react';
import type {
  NationalLayerConfig,
  PoiCategoryId,
  RiskDisplayMode,
  SearchStatItem,
  WaybackRelease,
} from '@/lib/types';
import { CloseIcon } from './Icons';
import { LayerControlsContent } from './LayerControlsContent';
import { SettingsContent } from './SettingsContent';
import type { SatelliteSourceId } from './MapCanvas';

export type BasemapId = 'osm' | 'satellite' | 'dark';

export interface ActiveLayerState {
  visible: boolean;
  opacity: number;
  status: 'idle' | 'loading' | 'loaded' | 'error';
  errorMessage?: string;
}

interface LayerControlDrawerProps {
  open: boolean;
  initialTab?: 'layers' | 'settings';
  onClose: () => void;
  basemap: BasemapId;
  onChangeBasemap: (id: BasemapId) => void;
  satelliteSource: SatelliteSourceId;
  onChangeSatelliteSource: (source: SatelliteSourceId) => void;
  currentZoom: number;
  waybackLoading: boolean;
  waybackReleases: WaybackRelease[];
  waybackIndex: number;
  onSelectWaybackIndex: (index: number) => void;
  layers: NationalLayerConfig[];
  layerStates: Record<string, ActiveLayerState>;
  onToggleLayer: (layerId: string) => void;
  onChangeOpacity: (layerId: string, opacity: number) => void;
  showCommunityPins: boolean;
  onToggleCommunityPins: () => void;
  showPoiLabels: boolean;
  onTogglePoiLabels: () => void;
  showSatelliteRoads: boolean;
  onToggleSatelliteRoads: () => void;
  riskDisplayMode: RiskDisplayMode;
  onChangeRiskDisplayMode: (mode: RiskDisplayMode) => void;
  enabledPoiCategories: Record<PoiCategoryId, boolean>;
  onTogglePoiCategory: (id: PoiCategoryId) => void;
  onSetAllPoiCategories: (enabled: boolean) => void;
  localSearchStats: SearchStatItem[];
  onResetPreferences: () => void;
  onReplayTutorial: () => void;
  githubRepoUrl: string;
}

export function LayerControlDrawer({
  open,
  initialTab = 'layers',
  onClose,
  basemap,
  onChangeBasemap,
  satelliteSource,
  onChangeSatelliteSource,
  currentZoom,
  waybackLoading,
  waybackReleases,
  waybackIndex,
  onSelectWaybackIndex,
  layers,
  layerStates,
  onToggleLayer,
  onChangeOpacity,
  showCommunityPins,
  onToggleCommunityPins,
  showPoiLabels,
  onTogglePoiLabels,
  showSatelliteRoads,
  onToggleSatelliteRoads,
  riskDisplayMode,
  onChangeRiskDisplayMode,
  enabledPoiCategories,
  onTogglePoiCategory,
  onSetAllPoiCategories,
  localSearchStats,
  onResetPreferences,
  onReplayTutorial,
  githubRepoUrl,
}: LayerControlDrawerProps) {
  const [drawerTab, setDrawerTab] = useState<'layers' | 'settings'>(initialTab);

  useEffect(() => {
    setDrawerTab(initialTab);
  }, [initialTab, open]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && window.innerWidth < 768) onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <aside
      id="layer-control-drawer"
      aria-label="Pengaturan Layer dan Setelan"
      className="ceklahan-drawer-enter fixed top-[124px] left-3 z-30 flex max-h-[calc(100dvh-140px)] w-[calc(100vw-24px)] max-w-[380px] flex-col rounded-lg border md:hidden"
      style={{
        backgroundColor: 'var(--surface-primary)',
        borderColor: 'var(--border-subtle)',
        boxShadow: 'var(--shadow-float)',
      }}
    >
      <div
        className="flex items-center justify-between gap-2 border-b px-3 py-2.5"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <div
          className="grid flex-1 grid-cols-2 gap-1 rounded-md p-0.5"
          style={{ backgroundColor: 'var(--surface-recessed)' }}
        >
          {(
            [
              { id: 'layers', label: 'Layer & Peta' },
              { id: 'settings', label: 'Setelan' },
            ] as const
          ).map((tab) => {
            const active = drawerTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setDrawerTab(tab.id)}
                className="min-h-9 rounded-[4px] text-xs font-semibold transition-colors"
                style={{
                  backgroundColor: active ? 'var(--surface-elevated)' : 'transparent',
                  color: active ? 'var(--brand-text)' : 'var(--ink-secondary)',
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup panel"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg"
          style={{ color: 'var(--ink-secondary)' }}
        >
          <CloseIcon className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-2.5 ceklahan-scroll">
        {drawerTab === 'layers' ? (
          <LayerControlsContent
            idPrefix="mobile-layer"
            basemap={basemap}
            onChangeBasemap={onChangeBasemap}
            showBasemapSelector
            satelliteSource={satelliteSource}
            onChangeSatelliteSource={onChangeSatelliteSource}
            currentZoom={currentZoom}
            waybackLoading={waybackLoading}
            waybackReleases={waybackReleases}
            waybackIndex={waybackIndex}
            onSelectWaybackIndex={onSelectWaybackIndex}
            layers={layers}
            layerStates={layerStates}
            onToggleLayer={onToggleLayer}
            onChangeOpacity={onChangeOpacity}
            showCommunityPins={showCommunityPins}
            onToggleCommunityPins={onToggleCommunityPins}
          />
        ) : (
          <SettingsContent
            idPrefix="mobile-settings"
            showPoiLabels={showPoiLabels}
            onTogglePoiLabels={onTogglePoiLabels}
            showSatelliteRoads={showSatelliteRoads}
            onToggleSatelliteRoads={onToggleSatelliteRoads}
            showCommunityPins={showCommunityPins}
            onToggleCommunityPins={onToggleCommunityPins}
            riskDisplayMode={riskDisplayMode}
            onChangeRiskDisplayMode={onChangeRiskDisplayMode}
            enabledPoiCategories={enabledPoiCategories}
            onTogglePoiCategory={onTogglePoiCategory}
            onSetAllPoiCategories={onSetAllPoiCategories}
            localSearchStats={localSearchStats}
            onResetPreferences={onResetPreferences}
            onReplayTutorial={() => {
              onClose();
              onReplayTutorial();
            }}
            githubRepoUrl={githubRepoUrl}
          />
        )}
      </div>
    </aside>
  );
}
