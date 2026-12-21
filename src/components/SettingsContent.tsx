'use client';

import React, { useEffect, useState } from 'react';
import type { PoiCategoryId, RiskDisplayMode, SearchStatItem } from '@/lib/types';
import { formatCompactCount } from '@/lib/github';
import { POI_LEGEND_ITEMS } from '@/lib/poi-filters';
import { AuthOtpBox } from './AuthOtpBox';
import { ToggleSwitch } from './ToggleSwitch';
import { BarChartIcon, DoubleChevronLeftIcon, ExternalIcon, StarIcon } from './Icons';

interface SettingsContentProps {
  idPrefix: string;
  showPoiLabels: boolean;
  onTogglePoiLabels: () => void;
  showSatelliteRoads: boolean;
  onToggleSatelliteRoads: () => void;
  showCommunityPins: boolean;
  onToggleCommunityPins: () => void;
  riskDisplayMode: RiskDisplayMode;
  onChangeRiskDisplayMode: (mode: RiskDisplayMode) => void;
  enabledPoiCategories: Record<PoiCategoryId, boolean>;
  onTogglePoiCategory: (id: PoiCategoryId) => void;
  onSetAllPoiCategories: (enabled: boolean) => void;
  localSearchStats: SearchStatItem[];
  onResetPreferences: () => void;
  onReplayTutorial?: () => void;
  githubRepoUrl: string;
  githubStars?: number | null;
  onClose?: () => void;
}

function LegendGlyph({
  shape,
  color,
}: {
  shape: (typeof POI_LEGEND_ITEMS)[number]['shape'];
  color: string;
}) {
  if (shape === 'crescent') {
    return (
      <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" aria-hidden="true">
        <path d="M10.5 3.5A4.8 4.8 0 1 0 10.5 12.5A3.7 3.7 0 1 1 10.5 3.5Z" fill={color} />
        <circle cx="11.2" cy="7.5" r="1" fill={color} />
      </svg>
    );
  }
  if (shape === 'cross') {
    return (
      <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" aria-hidden="true">
        <path d="M8 3.2V12.8M3.2 8H12.8" stroke={color} strokeWidth="2.6" strokeLinecap="square" />
      </svg>
    );
  }
  if (shape === 'cap') {
    return (
      <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" aria-hidden="true">
        <path d="M1.8 6.8L8 3.5L14.2 6.8L8 10L1.8 6.8Z" fill={color} />
        <path d="M4.2 8.4V11.2C4.2 12 6 12.7 8 12.7C10 12.7 11.8 12 11.8 11.2V8.4" stroke={color} strokeWidth="1.2" />
      </svg>
    );
  }
  if (shape === 'bag') {
    return (
      <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" aria-hidden="true">
        <rect x="3.2" y="5.5" width="9.6" height="7.5" rx="1.2" fill={color} />
        <path d="M5.6 5.5V4.4A2.4 2.4 0 0 1 10.4 4.4V5.5" stroke={color} strokeWidth="1.4" />
      </svg>
    );
  }
  if (shape === 'bus') {
    return (
      <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" aria-hidden="true">
        <rect x="3.2" y="2.8" width="9.6" height="9" rx="1.8" stroke={color} strokeWidth="1.4" />
        <path d="M3.6 7.5H12.4M5.4 13H6.4M9.6 13H10.6" stroke={color} strokeWidth="1.4" strokeLinecap="square" />
      </svg>
    );
  }
  if (shape === 'tree') {
    return (
      <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" aria-hidden="true">
        <circle cx="8" cy="6.2" r="3.6" fill={color} />
        <path d="M8 9.6V13.2" stroke={color} strokeWidth="1.8" strokeLinecap="square" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" aria-hidden="true">
      <path d="M2 8.2C4 5.8 6 5.8 8 8.2C10 10.6 12 10.6 14 8.2" stroke={color} strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

export function SettingsContent({
  idPrefix,
  showPoiLabels,
  onTogglePoiLabels,
  showSatelliteRoads,
  onToggleSatelliteRoads,
  showCommunityPins,
  onToggleCommunityPins,
  riskDisplayMode,
  onChangeRiskDisplayMode,
  enabledPoiCategories,
  onTogglePoiCategory,
  onSetAllPoiCategories,
  localSearchStats,
  onResetPreferences,
  onReplayTutorial,
  githubRepoUrl,
  githubStars = null,
  onClose,
}: SettingsContentProps) {
  const [chartScope, setChartScope] = useState<'local' | 'global'>('local');
  const [globalStats, setGlobalStats] = useState<SearchStatItem[]>([]);
  const [globalLoading, setGlobalLoading] = useState(false);

  useEffect(() => {
    if (chartScope !== 'global') return;
    const controller = new AbortController();
    setGlobalLoading(true);
    fetch('/api/search-stats', { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((body: { items?: SearchStatItem[] } | null) => {
        if (body && Array.isArray(body.items)) {
          setGlobalStats(body.items);
        }
      })
      .catch(() => undefined)
      .finally(() => setGlobalLoading(false));
    return () => controller.abort();
  }, [chartScope]);

  const activeStats = (chartScope === 'local' ? localSearchStats : globalStats).slice(0, 6);
  const maxCount = Math.max(1, ...activeStats.map((s) => s.count));
  const allEnabled = POI_LEGEND_ITEMS.every((i) => enabledPoiCategories[i.id]);

  return (
    <div className="space-y-2">
      <section className="hud-card p-2.5" aria-label="Pengaturan Tampilan Peta">
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="truncate text-sm font-bold" style={{ color: 'var(--ink-primary)' }}>
              Pengaturan
            </h2>
            <p className="truncate text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
              Legenda, gaya risiko, statistik, dan akun warga
            </p>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-expanded={true}
              aria-controls="desktop-floating-cards"
              aria-label="Tutup panel pengaturan"
              title="Tutup kartu"
              className="hud-tile flex h-8 w-8 shrink-0 items-center justify-center"
              style={{ color: 'var(--ink-primary)' }}
            >
              <DoubleChevronLeftIcon className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="space-y-1.5">
          <div className="hud-tile p-2">
            <p className="text-xs font-semibold" style={{ color: 'var(--ink-primary)' }}>
              Tampilan Kartu Risiko Bencana
            </p>
            <div
              className="mt-1.5 grid grid-cols-2 gap-1 rounded-md p-0.5"
              style={{ backgroundColor: 'var(--surface-primary)' }}
            >
              {(
                [
                  { id: 'standard', label: 'Standar (Badge)' },
                  { id: 'circle', label: 'Lingkaran (%)' },
                ] as const
              ).map((opt) => {
                const active = riskDisplayMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeRiskDisplayMode(opt.id)}
                    aria-pressed={active}
                    className="min-h-8 rounded-[4px] px-2 text-[11px] font-semibold transition-colors"
                    style={{
                      backgroundColor: active ? 'var(--brand-core)' : 'transparent',
                      color: active ? 'var(--brand-ink)' : 'var(--ink-secondary)',
                    }}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="hud-tile p-2">
            <label
              htmlFor={`${idPrefix}-poi-toggle`}
              className="flex min-h-7 cursor-pointer items-center justify-between gap-2 text-xs font-semibold"
              style={{ color: 'var(--ink-primary)' }}
            >
              <span>Ikon Tempat &amp; Legenda (POI)</span>
              <ToggleSwitch
                id={`${idPrefix}-poi-toggle`}
                checked={showPoiLabels}
                onChange={onTogglePoiLabels}
              />
            </label>
            <p className="mt-1 text-[11px] leading-snug" style={{ color: 'var(--ink-secondary)' }}>
              Tampilkan ikon tempat di mode Terang, Gelap, dan Satelit (zoom 14+).
            </p>
          </div>

          <div className="hud-tile p-2">
            <label
              htmlFor={`${idPrefix}-sat-roads-toggle`}
              className="flex min-h-7 cursor-pointer items-center justify-between gap-2 text-xs font-semibold"
              style={{ color: 'var(--ink-primary)' }}
            >
              <span>Label Jalan &amp; Wilayah (Satelit)</span>
              <ToggleSwitch
                id={`${idPrefix}-sat-roads-toggle`}
                checked={showSatelliteRoads}
                onChange={onToggleSatelliteRoads}
              />
            </label>
          </div>

          <div className="hud-tile p-2">
            <label
              htmlFor={`${idPrefix}-community-toggle`}
              className="flex min-h-7 cursor-pointer items-center justify-between gap-2 text-xs font-semibold"
              style={{ color: 'var(--ink-primary)' }}
            >
              <span>Pin Catatan Warga</span>
              <ToggleSwitch
                id={`${idPrefix}-community-toggle`}
                checked={showCommunityPins}
                onChange={onToggleCommunityPins}
              />
            </label>
            <p className="mt-1 text-[11px] leading-snug" style={{ color: 'var(--ink-secondary)' }}>
              Tampilkan pin laporan komunitas berbasis Git dan Supabase di atas peta.
            </p>
          </div>
        </div>
      </section>

      <section className="hud-card p-2.5" aria-label="Filter Legenda Ikon Peta">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-bold" style={{ color: 'var(--ink-primary)' }}>
            Filter Legenda Ikon Peta
          </h3>
          <button
            type="button"
            onClick={() => onSetAllPoiCategories(!allEnabled)}
            className="text-[11px] font-semibold underline"
            style={{ color: 'var(--brand-text)' }}
          >
            {allEnabled ? 'Kosongkan' : 'Pilih Semua'}
          </button>
        </div>
        <p className="mt-0.5 text-[11px] leading-snug" style={{ color: 'var(--ink-secondary)' }}>
          Pilih kategori ikon yang ingin ditampilkan di ketiga gaya peta.
        </p>

        <ul className="mt-2 grid grid-cols-1 gap-1">
          {POI_LEGEND_ITEMS.map((item) => {
            const checked = enabledPoiCategories[item.id];
            return (
              <li key={item.id}>
                <label
                  className="flex cursor-pointer items-center justify-between gap-2 rounded-md px-2 py-1 text-[11px] font-medium"
                  style={{
                    backgroundColor: 'var(--surface-recessed)',
                    color: 'var(--ink-primary)',
                    opacity: showPoiLabels && checked ? 1 : 0.65,
                  }}
                >
                  <span className="flex items-center gap-2">
                    <span
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-black/15"
                      style={{ backgroundColor: item.bg }}
                    >
                      <LegendGlyph shape={item.shape} color={item.color} />
                    </span>
                    <span>{item.label}</span>
                  </span>
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={!showPoiLabels}
                    onChange={() => onTogglePoiCategory(item.id)}
                    className="h-4 w-4 accent-[#17594A]"
                  />
                </label>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="hud-card p-2.5" aria-label="Statistik Wilayah Paling Sering Dicari">
        <div className="flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-1.5 text-xs font-bold" style={{ color: 'var(--ink-primary)' }}>
            <BarChartIcon className="h-3.5 w-3.5" />
            <span>Wilayah Sering Dicari</span>
          </h3>
          <div
            className="inline-flex rounded-[4px] p-0.5"
            style={{ backgroundColor: 'var(--surface-recessed)' }}
          >
            {(
              [
                { id: 'local', label: 'Saya' },
                { id: 'global', label: 'Publik' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setChartScope(opt.id)}
                className="rounded-[3px] px-2 py-0.5 text-[10px] font-semibold"
                style={{
                  backgroundColor: chartScope === opt.id ? 'var(--brand-core)' : 'transparent',
                  color: chartScope === opt.id ? 'var(--brand-ink)' : 'var(--ink-secondary)',
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {chartScope === 'global' && globalLoading ? (
          <p className="mt-2 text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
            Memuat statistik wilayah populer...
          </p>
        ) : activeStats.length === 0 ? (
          <p className="mt-2 text-[11px] leading-snug" style={{ color: 'var(--ink-secondary)' }}>
            {chartScope === 'local'
              ? 'Belum ada riwayat pencarian tersimpan (muncul setelah Anda mencari wilayah dan menerima cookie preferensi).'
              : 'Belum ada data pencarian publik tercatat di Supabase.'}
          </p>
        ) : (
          <ul className="mt-2 space-y-1.5">
            {activeStats.map((stat) => {
              const pct = Math.max(8, Math.round((stat.count / maxCount) * 100));
              return (
                <li key={stat.areaKey} className="space-y-0.5">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="truncate font-medium" style={{ color: 'var(--ink-primary)' }}>
                      {stat.label}
                    </span>
                    <span className="font-mono-tabular font-semibold" style={{ color: 'var(--ink-secondary)' }}>
                      {stat.count}x
                    </span>
                  </div>
                  <div
                    className="h-2 w-full overflow-hidden rounded-full"
                    style={{ backgroundColor: 'var(--surface-recessed)' }}
                  >
                    <div
                      className="h-full rounded-full transition-all duration-200"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: 'var(--brand-core)',
                      }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="hud-card p-2.5" aria-label="Akun Warga OTP">
        <h3 className="mb-1.5 text-xs font-bold" style={{ color: 'var(--ink-primary)' }}>
          Akun Warga (Email OTP)
        </h3>
        <AuthOtpBox idPrefix={`${idPrefix}-otp`} compact />
      </section>

      <section className="hud-card p-2.5" aria-label="Proyek dan Preferensi Lokal">
        <h3 className="text-xs font-bold" style={{ color: 'var(--ink-primary)' }}>
          Proyek &amp; Data Lokal
        </h3>
        <div className="mt-2 flex flex-col gap-1.5">
          {onReplayTutorial && (
            <button
              type="button"
              onClick={onReplayTutorial}
              className="hud-tile min-h-9 w-full px-3 text-left text-xs font-semibold transition-colors"
              style={{ color: 'var(--ink-primary)' }}
            >
              Putar Ulang Tutorial
            </button>
          )}

          <button
            type="button"
            onClick={onResetPreferences}
            className="hud-tile min-h-9 w-full px-3 text-left text-xs font-semibold transition-colors"
            style={{ color: 'var(--ink-primary)' }}
          >
            Reset Preferensi &amp; Bobot Skor
          </button>

          <a
            href={githubRepoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="hud-tile flex min-h-9 w-full items-center justify-between px-3 text-xs font-semibold transition-colors"
            style={{ color: 'var(--brand-text)' }}
          >
            <span>Repositori GitHub CekLahan</span>
            <span className="flex items-center gap-1.5">
              {githubStars !== null && (
                <span
                  className="font-mono-tabular inline-flex items-center gap-0.5 rounded-[4px] px-1.5 py-0.5 text-[10px] font-semibold leading-none"
                  style={{
                    backgroundColor: 'var(--surface-recessed)',
                    color: 'var(--ink-primary)',
                  }}
                >
                  <StarIcon className="h-2.5 w-2.5 shrink-0" />
                  <span>{formatCompactCount(githubStars)}</span>
                </span>
              )}
              <ExternalIcon className="h-3.5 w-3.5" />
            </span>
          </a>
        </div>
      </section>
    </div>
  );
}
