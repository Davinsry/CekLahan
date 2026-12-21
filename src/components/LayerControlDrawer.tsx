'use client';

import React, { useEffect } from 'react';
import type { NationalLayerConfig, WaybackRelease } from '@/lib/types';
import { CloseIcon } from './Icons';
import { LayerControlsContent } from './LayerControlsContent';
import { ToggleSwitch } from './ToggleSwitch';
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
  githubRepoUrl: string;
}

export function LayerControlDrawer({
  open,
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
  githubRepoUrl,
}: LayerControlDrawerProps) {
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
      aria-label="Pengaturan Layer Peta"
      className="fixed top-[124px] left-3 z-30 flex max-h-[calc(100dvh-140px)] w-[calc(100vw-24px)] max-w-[360px] flex-col rounded-lg border md:hidden"
      style={{
        backgroundColor: 'var(--surface-primary)',
        borderColor: 'var(--border-subtle)',
        boxShadow: 'var(--shadow-float)',
      }}
    >
      <div
        className="flex items-center justify-between border-b px-4 py-3"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <div>
          <h2 className="text-sm font-bold" style={{ color: 'var(--ink-primary)' }}>
            Kontrol Layer & Peta Dasar
          </h2>
          <p className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
            Pilih peta dasar, riwayat satelit, dan overlay resmi.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup panel layer"
          className="flex h-11 w-11 items-center justify-center rounded-lg"
          style={{ color: 'var(--ink-secondary)' }}
        >
          <CloseIcon className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-2.5 ceklahan-scroll">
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

        <section
          aria-label="Pengaturan Peta"
          className="space-y-2 border-t pt-3"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <h3 className="text-xs font-semibold" style={{ color: 'var(--ink-secondary)' }}>
            Pengaturan & Legenda
          </h3>
          <div className="hud-tile p-3">
            <label
              htmlFor="mobile-poi-toggle"
              className="flex min-h-8 cursor-pointer items-center justify-between gap-3 text-xs font-semibold"
              style={{ color: 'var(--ink-primary)' }}
            >
              <span>Ikon Tempat & Legenda (POI)</span>
              <ToggleSwitch
                id="mobile-poi-toggle"
                checked={showPoiLabels}
                onChange={onTogglePoiLabels}
              />
            </label>
          </div>
          <div className="hud-tile p-3">
            <label
              htmlFor="mobile-sat-roads-toggle"
              className="flex min-h-8 cursor-pointer items-center justify-between gap-3 text-xs font-semibold"
              style={{ color: 'var(--ink-primary)' }}
            >
              <span>Label Jalan & Wilayah (Satelit)</span>
              <ToggleSwitch
                id="mobile-sat-roads-toggle"
                checked={showSatelliteRoads}
                onChange={onToggleSatelliteRoads}
              />
            </label>
          </div>
          <a
            href={githubRepoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="hud-tile flex min-h-11 items-center justify-center text-xs font-semibold"
            style={{ color: 'var(--brand-text)' }}
          >
            Buka GitHub CekLahan
          </a>
        </section>
      </div>
    </aside>
  );
}
