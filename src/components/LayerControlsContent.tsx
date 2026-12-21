'use client';

import React from 'react';
import type { LayerCategory, NationalLayerConfig, WaybackRelease } from '@/lib/types';
import type { ActiveLayerState, BasemapId } from './LayerControlDrawer';
import type { SatelliteSourceId } from './MapCanvas';
import { ToggleSwitch } from './ToggleSwitch';

interface LayerControlsContentProps {
  idPrefix: string;
  basemap: BasemapId;
  onChangeBasemap: (id: BasemapId) => void;
  showBasemapSelector?: boolean;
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
}

const CATEGORY_ORDER: Array<{ key: LayerCategory; label: string }> = [
  { key: 'bencana', label: 'Bencana (InaRISK BNPB)' },
  { key: 'geologi', label: 'Geologi (Badan Geologi ESDM)' },
  { key: 'pertanahan', label: 'Pertanahan (BHUMI ATR/BPN)' },
  { key: 'tata_ruang', label: 'Tata Ruang (GISTARU ATR/BPN)' },
];

export function LayerControlsContent({
  idPrefix,
  basemap,
  onChangeBasemap,
  showBasemapSelector = false,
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
}: LayerControlsContentProps) {
  const latestIndex = Math.max(0, waybackReleases.length - 1);
  const clampedWaybackIndex = Math.min(waybackIndex, latestIndex);
  const activeRelease = waybackReleases[clampedWaybackIndex] ?? null;
  const isHistorical = waybackReleases.length > 0 && clampedWaybackIndex < latestIndex;

  return (
    <div className="space-y-3">
      {(showBasemapSelector || basemap === 'satellite') && (
        <section aria-label="Peta Dasar">
          {showBasemapSelector && (
            <>
              <h3 className="mb-1.5 text-xs font-semibold" style={{ color: 'var(--ink-secondary)' }}>
                Peta Dasar (Basemap)
              </h3>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'osm', label: 'Peta Jalan' },
                    { id: 'satellite', label: 'Citra Satelit' },
                    { id: 'dark', label: 'Peta Gelap' },
                  ] as const
                ).map((opt) => {
                  const active = basemap === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChangeBasemap(opt.id)}
                      aria-pressed={active}
                      className="min-h-10 rounded-md border px-2 text-xs font-semibold transition-colors"
                      style={{
                        backgroundColor: active ? 'var(--brand-core)' : 'var(--surface-elevated)',
                        color: active ? 'var(--brand-ink)' : 'var(--ink-primary)',
                        borderColor: active ? 'var(--brand-core)' : 'var(--border-subtle)',
                      }}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {basemap === 'satellite' && (
            <div
              className={`${showBasemapSelector ? 'mt-2 ' : ''}space-y-2 rounded-md border p-2`}
            style={{
              backgroundColor: 'var(--surface-elevated)',
              borderColor:
                satelliteSource === 'standard' && isHistorical
                  ? 'var(--accent-core)'
                  : 'var(--border-subtle)',
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold" style={{ color: 'var(--ink-primary)' }}>
                Pengaturan Citra Satelit
              </span>
              <span
                className="font-mono-tabular rounded px-1.5 py-0.5 text-[11px] font-medium"
                style={{
                  backgroundColor: 'var(--surface-recessed)',
                  color: 'var(--ink-secondary)',
                }}
              >
                Zoom z{currentZoom.toFixed(1)}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { id: 'standard', label: 'Standar / Arsip' },
                  { id: 'clarity', label: 'Clarity (Jernih)' },
                ] as const
              ).map((src) => {
                const active = satelliteSource === src.id;
                return (
                  <button
                    key={src.id}
                    type="button"
                    onClick={() => onChangeSatelliteSource(src.id)}
                    aria-pressed={active}
                    className="min-h-10 rounded-md border px-2 text-[11px] font-semibold transition-colors"
                    style={{
                      backgroundColor: active ? 'var(--brand-soft)' : 'var(--surface-primary)',
                      color: active ? 'var(--brand-soft-ink)' : 'var(--ink-secondary)',
                      borderColor: active ? 'var(--brand-core)' : 'var(--border-subtle)',
                    }}
                  >
                    {src.label}
                  </button>
                );
              })}
            </div>

            {satelliteSource === 'clarity' ? (
              <p className="text-[11px] leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                Esri World Imagery Clarity menampilkan citra arsip terpilih yang lebih tajam dan minim awan di banyak wilayah. Untuk mengecek riwayat tahunan, pilih mode Standar / Arsip.
              </p>
            ) : (
              <div className="space-y-2 border-t pt-2.5" style={{ borderColor: 'var(--border-subtle)' }}>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold" style={{ color: 'var(--ink-primary)' }}>
                    Riwayat Tahun (Wayback)
                  </span>
                  {activeRelease && (
                    <span
                      className="font-mono-tabular rounded px-1.5 py-0.5 text-[11px] font-semibold"
                      style={{
                        backgroundColor: isHistorical
                          ? 'var(--accent-core)'
                          : 'var(--brand-soft)',
                        color: isHistorical
                          ? 'var(--accent-ink)'
                          : 'var(--brand-soft-ink)',
                      }}
                    >
                      {isHistorical ? activeRelease.date : `Terbaru (${activeRelease.year})`}
                    </span>
                  )}
                </div>

                {waybackLoading ? (
                  <p className="text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
                    Memuat daftar arsip citra satelit...
                  </p>
                ) : waybackReleases.length > 0 ? (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="font-mono-tabular text-[11px] font-semibold"
                        style={{ color: 'var(--ink-secondary)' }}
                      >
                        {waybackReleases[0]?.year}
                      </span>
                      <label htmlFor={`${idPrefix}-wayback-slider`} className="sr-only">
                        Pilih tahun citra satelit historis
                      </label>
                      <input
                        id={`${idPrefix}-wayback-slider`}
                        type="range"
                        min={0}
                        max={latestIndex}
                        value={clampedWaybackIndex}
                        onChange={(e) => onSelectWaybackIndex(Number(e.target.value))}
                        className="ceklahan-range flex-1"
                        style={
                          {
                            '--range-pct': `${latestIndex > 0 ? (clampedWaybackIndex / latestIndex) * 100 : 100}%`,
                            '--range-fill': 'var(--accent-core)',
                            '--range-glow': 'rgba(217, 119, 36, 0.3)',
                          } as React.CSSProperties
                        }
                      />
                      <span
                        className="font-mono-tabular text-[11px] font-semibold"
                        style={{ color: 'var(--ink-secondary)' }}
                      >
                        {waybackReleases[latestIndex]?.year}
                      </span>
                    </div>

                    {isHistorical && (
                      <button
                        type="button"
                        onClick={() => onSelectWaybackIndex(latestIndex)}
                        className="min-h-8 text-[11px] font-semibold underline underline-offset-2"
                        style={{ color: 'var(--brand-text)' }}
                      >
                        Kembali ke citra terbaru ({waybackReleases[latestIndex]?.year})
                      </button>
                    )}
                  </div>
                ) : null}

                <p className="text-[10px] leading-snug" style={{ color: 'var(--ink-secondary)' }}>
                  Tahan level zoom yang sama saat menggeser tahun agar lapisan citra konsisten. Ketersediaan tahun bergantung pada arsip satelit Esri.
                </p>
              </div>
            )}
          </div>
          )}
        </section>
      )}

      {CATEGORY_ORDER.map((cat) => {
        const catLayers = layers.filter((l) => l.category === cat.key);
        if (catLayers.length === 0) return null;

        return (
          <section key={cat.key} aria-label={cat.label}>
            <h3 className="mb-1.5 text-xs font-semibold" style={{ color: 'var(--ink-secondary)' }}>
              {cat.label}
            </h3>
            <div className="space-y-1.5">
              {catLayers.map((layer) => {
                const st = layerStates[layer.id] ?? {
                  visible: false,
                  opacity: layer.default_opacity,
                  status: 'idle',
                };
                const pct = Math.round(st.opacity * 100);
                const toggleId = `${idPrefix}-toggle-${layer.id}`;
                const opacityId = `${idPrefix}-opacity-${layer.id}`;

                return (
                  <div
                    key={layer.id}
                    className="rounded-md border p-2"
                    style={{
                      backgroundColor: 'var(--surface-elevated)',
                      borderColor: st.visible ? 'var(--brand-core)' : 'var(--border-subtle)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <label
                        htmlFor={toggleId}
                        className="flex min-h-8 flex-1 cursor-pointer items-center justify-between gap-3 text-xs font-semibold"
                        style={{ color: 'var(--ink-primary)' }}
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <span className="leading-snug">{layer.name}</span>
                          {st.visible && st.status === 'loading' && (
                            <span
                              className="shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium"
                              style={{
                                backgroundColor: 'var(--brand-soft)',
                                color: 'var(--brand-soft-ink)',
                              }}
                            >
                              Memuat...
                            </span>
                          )}
                        </span>
                        <ToggleSwitch
                          id={toggleId}
                          checked={st.visible}
                          onChange={() => onToggleLayer(layer.id)}
                        />
                      </label>
                    </div>

                    {st.visible && (
                      <div className="mt-2.5 space-y-2">
                        <div className="flex items-center justify-between gap-3">
                          <label
                            htmlFor={opacityId}
                            className="text-[11px]"
                            style={{ color: 'var(--ink-secondary)' }}
                          >
                            Opasitas
                          </label>
                          <input
                            id={opacityId}
                            type="range"
                            min={0}
                            max={100}
                            value={pct}
                            onChange={(e) =>
                              onChangeOpacity(layer.id, Number(e.target.value) / 100)
                            }
                            className="ceklahan-range flex-1"
                            style={{ '--range-pct': `${pct}%` } as React.CSSProperties}
                          />
                          <span
                            className="font-mono-tabular w-9 text-right text-[11px] font-medium"
                            style={{ color: 'var(--ink-primary)' }}
                          >
                            {pct}%
                          </span>
                        </div>

                        {st.status === 'error' && (
                          <p
                            className="rounded px-2 py-1 text-[11px]"
                            style={{
                              backgroundColor: 'var(--status-high-bg)',
                              color: 'var(--status-high-ink)',
                            }}
                          >
                            {st.errorMessage ||
                              'Sebagian tile layer gagal dimuat dari server sumber.'}
                          </p>
                        )}

                        {layer.legend && layer.legend.length > 0 && (
                          <div
                            className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t pt-2"
                            style={{ borderColor: 'var(--border-subtle)' }}
                          >
                            {layer.legend.map((item) => (
                              <span
                                key={item.label}
                                className="inline-flex items-center gap-1.5 text-[11px]"
                                style={{ color: 'var(--ink-secondary)' }}
                              >
                                <span
                                  className="h-2.5 w-2.5 shrink-0 rounded-xs border border-black/20"
                                  style={{ backgroundColor: item.color }}
                                />
                                {item.label}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}

      <section aria-label="Lingkungan & Komunitas">
        <h3 className="mb-1.5 text-xs font-semibold" style={{ color: 'var(--ink-secondary)' }}>
          Lingkungan & Komunitas
        </h3>
        <div
          className="rounded-md border p-2"
          style={{
            backgroundColor: 'var(--surface-elevated)',
            borderColor: showCommunityPins ? 'var(--brand-core)' : 'var(--border-subtle)',
          }}
        >
          <label
            htmlFor={`${idPrefix}-toggle-community`}
            className="flex min-h-8 cursor-pointer items-center justify-between gap-3 text-xs font-semibold"
            style={{ color: 'var(--ink-primary)' }}
          >
            <span>Pin Catatan Warga (Git Registry)</span>
            <ToggleSwitch
              id={`${idPrefix}-toggle-community`}
              checked={showCommunityPins}
              onChange={onToggleCommunityPins}
            />
          </label>
          <p className="mt-1.5 text-[11px] leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
            Menampilkan titik catatan lapangan komunitas yang tersedia di registry.
          </p>
        </div>
      </section>
    </div>
  );
}
