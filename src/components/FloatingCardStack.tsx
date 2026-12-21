'use client';

import { useEffect, useState } from 'react';
import { formatCompactCount } from '@/lib/github';
import type {
  CommunityNoteItem,
  CompatibilityScoreResult,
  InspectResponse,
  NationalLayerConfig,
  PoiCategoryId,
  RedFlagItem,
  RiskDisplayMode,
  ScoreWeights,
  SearchStatItem,
  WaybackRelease,
} from '@/lib/types';
import type { IsochroneMode } from '@/lib/upstream/isochrone';
import {
  CekLahanMark,
  DoubleChevronLeftIcon,
  GitHubIcon,
  InspectPinIcon,
  LayersIcon,
  SettingsIcon,
  StarIcon,
  TrashIcon,
} from './Icons';
import { LayerControlsContent } from './LayerControlsContent';
import { SettingsContent } from './SettingsContent';
import type { ActiveLayerState, BasemapId } from './LayerControlDrawer';
import type { SatelliteSourceId } from './MapCanvas';
import type { PanelTabId } from './LocationContent';
import { SummaryTab } from './tabs/SummaryTab';
import { EnvironmentTab } from './tabs/EnvironmentTab';
import { TaxRegionTab } from './tabs/TaxRegionTab';
import { CommunityNotesTab } from './tabs/CommunityNotesTab';

export type SidebarView = 'layers' | 'inspect' | 'settings';

interface FloatingCardStackProps {
  open: boolean;
  onSetOpen: (open: boolean) => void;
  activeView: SidebarView;
  onSelectView: (view: SidebarView) => void;
  activeLayerCount: number;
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
  onNoteCreated?: (note: CommunityNoteItem) => void;
  onNoteDeleted?: (noteId: string) => void;
  selectedCoords: { lat: number; lng: number } | null;
  inspectLoading: boolean;
  inspectError: string | null;
  inspectData: InspectResponse | null;
  score: CompatibilityScoreResult | null;
  weights: ScoreWeights;
  onChangeWeights: (next: ScoreWeights) => void;
  activeTab: PanelTabId;
  onChangeTab: (tab: PanelTabId) => void;
  onClearSelection: () => void;
  onRetryInspect: () => void;
  highlightedRedFlagId: string | null;
  onHighlightRedFlag: (item: RedFlagItem) => void;
  isochroneActive: boolean;
  isochroneLoading: boolean;
  isochroneMode: IsochroneMode;
  isochroneError: string | null;
  onChangeIsochroneMode: (mode: IsochroneMode) => void;
  onToggleIsochrone: () => void;
  onFocusPoint: (lat: number, lng: number) => void;
  onFocusNote: (note: CommunityNoteItem) => void;
  onNotify?: (message: string) => void;
  githubRepoUrl: string;
}

const TABS: Array<{ id: PanelTabId; label: string }> = [
  { id: 'ringkasan', label: 'Ringkasan' },
  { id: 'lingkungan', label: 'Lingkungan' },
  { id: 'pajak', label: 'Pajak' },
  { id: 'catatan', label: 'Warga' },
];

function ScoreRing({ total, tier }: { total: number | null; tier: CompatibilityScoreResult['tier'] }) {
  const radius = 21;
  const circumference = 2 * Math.PI * radius;
  const pct = total !== null ? Math.max(0, Math.min(100, total)) : 0;
  const dashOffset = circumference - (pct / 100) * circumference;

  const strokeColor =
    tier === 'tinggi'
      ? 'var(--brand-text)'
      : tier === 'sedang'
        ? 'var(--accent-core)'
        : tier === 'rendah'
          ? '#DC2626'
          : 'var(--border-interactive)';

  return (
    <div
      className="relative flex h-13 w-13 shrink-0 items-center justify-center"
      aria-label={`Skor kecocokan ${total !== null ? `${total} dari 100` : 'belum tersedia'}`}
    >
      <svg viewBox="0 0 52 52" className="h-13 w-13 -rotate-90" aria-hidden="true">
        <circle
          cx="26"
          cy="26"
          r={radius}
          fill="none"
          stroke="var(--border-subtle)"
          strokeWidth="4"
        />
        <circle
          cx="26"
          cy="26"
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
        />
      </svg>
      <span
        className="font-mono-tabular absolute text-xs font-bold"
        style={{ color: 'var(--ink-primary)' }}
      >
        {total !== null ? total : '-'}
      </span>
    </div>
  );
}

export function FloatingCardStack({
  open,
  onSetOpen,
  activeView,
  onSelectView,
  activeLayerCount,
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
  onNoteCreated,
  onNoteDeleted,
  selectedCoords,
  inspectLoading,
  inspectError,
  inspectData,
  score,
  weights,
  onChangeWeights,
  activeTab,
  onChangeTab,
  onClearSelection,
  onRetryInspect,
  highlightedRedFlagId,
  onHighlightRedFlag,
  isochroneActive,
  isochroneLoading,
  isochroneMode,
  isochroneError,
  onChangeIsochroneMode,
  onToggleIsochrone,
  onFocusPoint,
  onFocusNote,
  onNotify,
  githubRepoUrl,
}: FloatingCardStackProps) {
  const [githubStars, setGithubStars] = useState<number | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/github-stars', { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((body: { stars?: unknown } | null) => {
        if (body && typeof body.stars === 'number' && Number.isFinite(body.stars)) {
          setGithubStars(Math.max(0, Math.floor(body.stars)));
        }
      })
      .catch(() => {
        // Biarkan kosong jika repo belum dipublikasikan atau API sedang dibatasi.
      });
    return () => controller.abort();
  }, []);

  const handleRailToggle = (view: SidebarView) => {
    if (open && activeView === view) {
      onSetOpen(false);
      return;
    }
    onSelectView(view);
    onSetOpen(true);
  };

  const layersActive = open && activeView === 'layers';
  const inspectActive = open && activeView === 'inspect';
  const settingsActive = open && activeView === 'settings';

  return (
    <>
      <nav
        id="desktop-sidebar-rail"
        aria-label="Sidebar Navigasi CekLahan"
        className="absolute top-0 bottom-0 left-0 z-30 hidden w-[72px] flex-col items-center border-r px-1.5 py-3.5 md:flex"
        style={{
          backgroundColor: 'var(--surface-primary)',
          borderColor: 'var(--border-subtle)',
          boxShadow: 'var(--shadow-float)',
        }}
      >
        <div className="flex flex-col items-center gap-1" title="CekLahan">
          <span style={{ color: 'var(--brand-text)' }}>
            <CekLahanMark className="h-6 w-6" />
          </span>
          <span
            className="text-[10px] font-bold tracking-tight"
            style={{ color: 'var(--ink-primary)' }}
          >
            CekLahan
          </span>
        </div>

        <div
          className="my-3 h-px w-9"
          style={{ backgroundColor: 'var(--border-subtle)' }}
          aria-hidden="true"
        />

        <div className="flex w-full flex-col items-center gap-1">
          <button
            type="button"
            onClick={() => handleRailToggle('inspect')}
            aria-pressed={inspectActive}
            aria-expanded={inspectActive}
            aria-controls="desktop-floating-cards"
            aria-label="Panel Lokasi"
            title="Lokasi"
            className="flex w-full flex-col items-center justify-center gap-1 rounded-md px-1 py-2 text-[10px] font-semibold transition-colors"
            style={{
              backgroundColor: inspectActive ? 'var(--brand-soft)' : 'transparent',
              color: inspectActive ? 'var(--brand-soft-ink)' : 'var(--ink-secondary)',
            }}
          >
            <span className="relative flex items-center justify-center">
              <InspectPinIcon className="h-5 w-5" />
              {selectedCoords && (
                <span
                  className="absolute -top-0.5 -right-1 h-2 w-2 rounded-full"
                  style={{ backgroundColor: 'var(--brand-text)' }}
                  aria-hidden="true"
                />
              )}
            </span>
            <span>Lokasi</span>
          </button>

          <button
            type="button"
            onClick={() => handleRailToggle('layers')}
            aria-pressed={layersActive}
            aria-expanded={layersActive}
            aria-controls="desktop-floating-cards"
            aria-label="Panel Layer"
            title="Layer"
            className="flex w-full flex-col items-center justify-center gap-1 rounded-md px-1 py-2 text-[10px] font-semibold transition-colors"
            style={{
              backgroundColor: layersActive ? 'var(--brand-soft)' : 'transparent',
              color: layersActive ? 'var(--brand-soft-ink)' : 'var(--ink-secondary)',
            }}
          >
            <span className="relative flex items-center justify-center">
              <LayersIcon className="h-5 w-5" />
              {activeLayerCount > 0 && (
                <span
                  className="font-mono-tabular absolute -top-1.5 -right-2.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[9px] font-bold"
                  style={{
                    backgroundColor: 'var(--brand-core)',
                    color: 'var(--brand-ink)',
                  }}
                >
                  {activeLayerCount}
                </span>
              )}
            </span>
            <span>Layer</span>
          </button>
        </div>

        <div className="mt-auto flex w-full flex-col items-center gap-1.5 pt-3">
          <div
            className="mb-1 h-px w-9"
            style={{ backgroundColor: 'var(--border-subtle)' }}
            aria-hidden="true"
          />

          <a
            href={githubRepoUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={
              githubStars !== null
                ? `Buka repositori GitHub CekLahan (${githubStars} bintang)`
                : 'Buka repositori GitHub CekLahan'
            }
            title={
              githubStars !== null
                ? `GitHub CekLahan (${githubStars} bintang)`
                : 'GitHub CekLahan'
            }
            className="flex w-full flex-col items-center justify-center gap-0.5 rounded-md px-1 py-2 text-[10px] font-semibold transition-colors hover:opacity-90"
            style={{ color: 'var(--ink-secondary)' }}
          >
            <GitHubIcon className="h-5 w-5" />
            <span>GitHub</span>
            {githubStars !== null && (
              <span
                className="font-mono-tabular mt-0.5 inline-flex items-center gap-0.5 rounded-[4px] px-1 py-px text-[9px] font-semibold leading-none"
                style={{
                  backgroundColor: 'var(--surface-recessed)',
                  color: 'var(--ink-primary)',
                }}
              >
                <StarIcon className="h-2.5 w-2.5 shrink-0" />
                <span>{formatCompactCount(githubStars)}</span>
              </span>
            )}
          </a>

          <button
            type="button"
            onClick={() => handleRailToggle('settings')}
            aria-pressed={settingsActive}
            aria-expanded={settingsActive}
            aria-controls="desktop-floating-cards"
            aria-label="Panel Pengaturan"
            title="Pengaturan"
            className="flex w-full flex-col items-center justify-center gap-1 rounded-md px-1 py-2 text-[10px] font-semibold transition-colors"
            style={{
              backgroundColor: settingsActive ? 'var(--brand-soft)' : 'transparent',
              color: settingsActive ? 'var(--brand-soft-ink)' : 'var(--ink-secondary)',
            }}
          >
            <SettingsIcon className="h-5 w-5" />
            <span>Setelan</span>
          </button>
        </div>
      </nav>

      {open && (
        <aside
          id="desktop-floating-cards"
          aria-label="Kartu Dashboard CekLahan"
          className="ceklahan-card-enter pointer-events-none absolute top-0 bottom-0 left-[72px] z-20 hidden w-[308px] flex-col md:flex lg:w-[336px] xl:w-[376px]"
        >
          <div className="pointer-events-auto flex max-h-full flex-col gap-2 overflow-y-auto p-2 ceklahan-scroll">
            {activeView === 'settings' ? (
              <SettingsContent
                idPrefix="desktop-settings"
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
                onReplayTutorial={onReplayTutorial}
                githubRepoUrl={githubRepoUrl}
                githubStars={githubStars}
                onClose={() => onSetOpen(false)}
              />
            ) : activeView === 'layers' ? (
              <section className="hud-card p-2.5" aria-label="Pengaturan Layer dan Peta Dasar">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="truncate text-sm font-bold" style={{ color: 'var(--ink-primary)' }}>
                      Layer & Peta Dasar
                    </h2>
                    <p className="truncate text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
                      Atur overlay risiko, geologi, dan satelit
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSetOpen(false)}
                    aria-expanded={true}
                    aria-controls="desktop-floating-cards"
                    aria-label="Tutup kartu layer"
                    title="Tutup kartu"
                    className="hud-tile flex h-8 w-8 shrink-0 items-center justify-center"
                    style={{ color: 'var(--ink-primary)' }}
                  >
                    <DoubleChevronLeftIcon className="h-3.5 w-3.5" />
                  </button>
                </div>

                <LayerControlsContent
                  idPrefix="desktop-layer"
                  basemap={basemap}
                  onChangeBasemap={onChangeBasemap}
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
              </section>
            ) : !selectedCoords ? (
              <section className="hud-card p-2.5" aria-label="Panduan Inspeksi">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-bold" style={{ color: 'var(--ink-primary)' }}>
                    Pilih titik pada peta
                  </h2>
                  <button
                    type="button"
                    onClick={() => onSetOpen(false)}
                    aria-expanded={true}
                    aria-controls="desktop-floating-cards"
                    aria-label="Tutup kartu lokasi"
                    title="Tutup kartu"
                    className="hud-tile flex h-8 w-8 items-center justify-center"
                    style={{ color: 'var(--ink-primary)' }}
                  >
                    <DoubleChevronLeftIcon className="h-3.5 w-3.5" />
                  </button>
                </div>
                <p
                  className="mt-2 text-xs leading-relaxed"
                  style={{ color: 'var(--ink-secondary)' }}
                >
                  Klik lokasi mana saja di Indonesia atau cari alamat di bar atas untuk melihat risiko bencana, lingkungan sekitar, dan estimasi BPHTB tanpa login.
                </p>
                <button
                  type="button"
                  onClick={() => onSelectView('layers')}
                  className="hud-tile mt-3 flex min-h-10 items-center gap-2 px-3 text-xs font-semibold"
                  style={{ color: 'var(--ink-primary)' }}
                >
                  <LayersIcon className="h-4 w-4" />
                  <span>Buka Kontrol Layer & Peta Dasar</span>
                </button>
              </section>
            ) : (
              <>
                <section className="hud-card p-2.5" aria-label="Ringkasan Lokasi Terpilih">
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <span
                      className="text-[11px] font-semibold tracking-wide uppercase"
                      style={{ color: 'var(--ink-secondary)' }}
                    >
                      Inspeksi Lokasi
                    </span>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={onClearSelection}
                        aria-label="Hapus titik terpilih"
                        title="Hapus titik"
                        className="flex h-8 w-8 items-center justify-center rounded-md border transition-colors hover:opacity-90"
                        style={{
                          backgroundColor: 'var(--status-high-bg)',
                          borderColor: 'var(--status-high-ink)',
                          color: 'var(--status-high-ink)',
                        }}
                      >
                        <TrashIcon className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onSetOpen(false)}
                        aria-expanded={true}
                        aria-controls="desktop-floating-cards"
                        aria-label="Tutup kartu lokasi"
                        title="Tutup kartu"
                        className="hud-tile flex h-8 w-8 items-center justify-center"
                        style={{ color: 'var(--ink-primary)' }}
                      >
                        <DoubleChevronLeftIcon className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2.5">
                    <div className="min-w-0 flex-1">
                      <h2
                        className="line-clamp-2 text-sm font-bold leading-snug"
                        style={{ color: 'var(--ink-primary)' }}
                      >
                        {inspectLoading
                          ? 'Memeriksa lokasi...'
                          : inspectData?.adminArea.displayName || 'Titik Terpilih'}
                      </h2>
                      <p
                        className="font-mono-tabular mt-1 text-[11px] font-medium"
                        style={{ color: 'var(--ink-secondary)' }}
                      >
                        {selectedCoords.lat.toFixed(5)}, {selectedCoords.lng.toFixed(5)}
                      </p>
                    </div>

                    {!inspectLoading && score && (
                      <ScoreRing total={score.total} tier={score.tier} />
                    )}
                  </div>

                  <div
                    role="tablist"
                    aria-label="Kategori informasi lokasi"
                    className="mt-2 grid grid-cols-4 gap-1 rounded-md p-0.5"
                    style={{ backgroundColor: 'var(--surface-recessed)' }}
                  >
                    {TABS.map((tab) => {
                      const active = activeTab === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => onChangeTab(tab.id)}
                          className="min-h-8 rounded-[4px] px-1 text-center text-[11px] font-semibold transition-colors"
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
                </section>

                {inspectLoading && (
                  <section className="hud-card space-y-2 p-2.5" aria-busy="true">
                    <p className="text-xs font-medium" style={{ color: 'var(--ink-secondary)' }}>
                      Mengambil data InaRISK BNPB, Geologi ESDM, elevasi, AQI, dan OSM sekitar...
                    </p>
                    <div className="grid grid-cols-2 gap-1.5">
                      <div className="hud-tile h-20 animate-pulse" />
                      <div className="hud-tile h-20 animate-pulse" />
                      <div className="hud-tile h-20 animate-pulse" />
                      <div className="hud-tile h-20 animate-pulse" />
                    </div>
                  </section>
                )}

                {!inspectLoading && inspectError && (
                  <section
                    className="hud-card p-2.5"
                    style={{
                      backgroundColor: 'var(--status-high-bg)',
                      color: 'var(--status-high-ink)',
                    }}
                  >
                    <p className="text-xs font-bold">Inspeksi lokasi tidak dapat diproses</p>
                    <p className="mt-1 text-xs leading-relaxed">{inspectError}</p>
                    <button
                      type="button"
                      onClick={onRetryInspect}
                      className="mt-2 min-h-9 rounded-md px-3 text-xs font-semibold"
                      style={{
                        backgroundColor: 'var(--brand-core)',
                        color: 'var(--brand-ink)',
                      }}
                    >
                      Coba Lagi
                    </button>
                  </section>
                )}

                {!inspectLoading && !inspectError && inspectData && score && (
                  <>
                    {activeTab === 'ringkasan' && (
                      <SummaryTab
                        data={inspectData}
                        score={score}
                        weights={weights}
                        onChangeWeights={onChangeWeights}
                        highlightedRedFlagId={highlightedRedFlagId}
                        onHighlightRedFlag={onHighlightRedFlag}
                        onNotify={onNotify}
                        modularCards
                        riskDisplayMode={riskDisplayMode}
                      />
                    )}
                    {activeTab === 'lingkungan' && (
                      <EnvironmentTab
                        data={inspectData}
                        isochroneActive={isochroneActive}
                        isochroneLoading={isochroneLoading}
                        isochroneMode={isochroneMode}
                        isochroneError={isochroneError}
                        onChangeIsochroneMode={onChangeIsochroneMode}
                        onToggleIsochrone={onToggleIsochrone}
                        onFocusPoint={onFocusPoint}
                        modularCards
                      />
                    )}
                    {activeTab === 'pajak' && (
                      <TaxRegionTab
                        data={inspectData}
                        githubRepoUrl={githubRepoUrl}
                        modularCards
                      />
                    )}
                    {activeTab === 'catatan' && (
                      <CommunityNotesTab
                        data={inspectData}
                        githubRepoUrl={githubRepoUrl}
                        onFocusNote={onFocusNote}
                        onNoteCreated={onNoteCreated}
                        onNoteDeleted={onNoteDeleted}
                        onNotify={onNotify}
                        modularCards
                      />
                    )}

                    <footer
                      className="hud-card px-2.5 py-2 text-[11px] leading-snug"
                      style={{ color: 'var(--ink-secondary)' }}
                    >
                      <strong style={{ color: 'var(--ink-primary)' }}>Disclaimer: </strong>
                      Data bersifat referensi awal, bukan dasar hukum transaksi. Verifikasi sertifikat dan pajak resmi tetap melalui BPN, PPAT/Notaris, dan Bapenda setempat.
                    </footer>
                  </>
                )}
              </>
            )}
          </div>
        </aside>
      )}
    </>
  );
}
