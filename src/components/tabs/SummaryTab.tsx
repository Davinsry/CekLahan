'use client';

import React, { useEffect, useRef, useState } from 'react';
import type {
  CompatibilityScoreResult,
  HazardMetric,
  InspectResponse,
  RedFlagItem,
  RiskDisplayMode,
  RiskLevel,
  ScoreWeights,
} from '@/lib/types';
import { formatDistance } from '@/lib/geo';
import { buildPortalLocationUrl, formatCoordinatePair } from '@/lib/portal-links';
import { DEFAULT_SCORE_WEIGHTS } from '@/lib/score';
import {
  ExternalIcon,
  InfoIcon,
  PinCrosshairIcon,
  RiskShapeIcon,
  SlidersIcon,
} from '../Icons';

interface SummaryTabProps {
  data: InspectResponse;
  score: CompatibilityScoreResult;
  weights: ScoreWeights;
  onChangeWeights: (next: ScoreWeights) => void;
  highlightedRedFlagId: string | null;
  onHighlightRedFlag: (item: RedFlagItem) => void;
  onNotify?: (message: string) => void;
  modularCards?: boolean;
  riskDisplayMode?: RiskDisplayMode;
}

const RISK_STYLES: Record<RiskLevel, { label: string; bg: string; ink: string; stroke: string }> = {
  rendah: {
    label: 'Rendah',
    bg: 'var(--status-low-bg)',
    ink: 'var(--status-low-ink)',
    stroke: '#16A34A',
  },
  sedang: {
    label: 'Sedang',
    bg: 'var(--status-mid-bg)',
    ink: 'var(--status-mid-ink)',
    stroke: '#D97706',
  },
  tinggi: {
    label: 'Tinggi',
    bg: 'var(--status-high-bg)',
    ink: 'var(--status-high-ink)',
    stroke: '#DC2626',
  },
  tidak_tersedia: {
    label: 'Tidak Tersedia',
    bg: 'var(--status-na-bg)',
    ink: 'var(--status-na-ink)',
    stroke: '#64748B',
  },
};

function shortDisasterName(label: string): string {
  return label
    .replace(/\s*\(InaRISK\)/i, '')
    .replace(/^Bahaya\s+/i, '')
    .replace(/^Letusan\s+/i, '')
    .trim();
}

function indexScaleExplanation(metric: HazardMetric): string {
  if (metric.status !== 'ok' || metric.numericValue === null) {
    return 'Data dari server instansi sumber sementara tidak merespons (timeout/sibuk). Nilai ini dikecualikan dari pembagi skor.';
  }
  if (metric.numericValue === 0) {
    return 'Nilai 0.00 berarti titik berada di luar poligon zona bahaya makro InaRISK BNPB (sangat rendah). Tetap cek drainase dan riwayat genangan lokal di lapangan.';
  }
  return `Nilai ${metric.numericValue.toFixed(2)} pada skala indeks bahaya 0.00 (aman) sampai 1.00 (sangat rawan).`;
}

function copyCoordsBestEffort(
  lat: number,
  lng: number,
  source: string,
  onNotify?: (message: string) => void
) {
  const coordText = formatCoordinatePair(lat, lng);
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    void navigator.clipboard.writeText(coordText).then(
      () => onNotify?.(`Koordinat ${coordText} disalin untuk ditempel di ${source}`),
      () => undefined
    );
  }
}

function SafetyRing({ metric }: { metric: HazardMetric }) {
  const radius = 15;
  const circumference = 2 * Math.PI * radius;
  const available = metric.status === 'ok' && metric.numericValue !== null;
  const safePct = available
    ? Math.round((1 - Math.max(0, Math.min(1, metric.numericValue ?? 0))) * 100)
    : 0;
  const offset = available ? circumference - (safePct / 100) * circumference : circumference;
  const stroke = RISK_STYLES[metric.level].stroke;

  return (
    <div className="relative flex h-10 w-10 shrink-0 items-center justify-center">
      <svg viewBox="0 0 38 38" className="h-10 w-10 -rotate-90" aria-hidden="true">
        <circle cx="19" cy="19" r={radius} fill="none" stroke="var(--border-subtle)" strokeWidth="3.5" />
        <circle
          cx="19"
          cy="19"
          r={radius}
          fill="none"
          stroke={stroke}
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
      <span className="font-mono-tabular absolute text-[9px] font-bold" style={{ color: 'var(--ink-primary)' }}>
        {available ? `${safePct}%` : '-'}
      </span>
    </div>
  );
}

function CompactDisasterTile({
  metric,
  lat,
  lng,
  onNotify,
  displayMode,
  isLeftColumn,
}: {
  metric: HazardMetric;
  lat: number;
  lng: number;
  onNotify?: (message: string) => void;
  displayMode: RiskDisplayMode;
  isLeftColumn: boolean;
}) {
  const [pinnedOpen, setPinnedOpen] = useState(false);
  const [hoverOpen, setHoverOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  const open = pinnedOpen || hoverOpen;
  const style = RISK_STYLES[metric.level];
  const portalLink = buildPortalLocationUrl(metric, lat, lng);

  useEffect(() => {
    if (!pinnedOpen) return;
    function onOutside(e: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setPinnedOpen(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setPinnedOpen(false);
        setHoverOpen(false);
      }
    }
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onKey);
    };
  }, [pinnedOpen]);

  return (
    <div ref={wrapperRef} className="hud-tile relative flex flex-col justify-between p-2">
      <div className="flex items-center justify-between gap-1">
        <h4 className="truncate text-xs font-semibold" style={{ color: 'var(--ink-secondary)' }}>
          {shortDisasterName(metric.label)}
        </h4>
        <div
          className="relative"
          onMouseEnter={() => setHoverOpen(true)}
          onMouseLeave={() => setHoverOpen(false)}
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setPinnedOpen((v) => !v);
            }}
            aria-expanded={open}
            aria-label={`Penjelasan ${metric.label}`}
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[4px] transition-colors hover:opacity-80"
            style={{ color: open ? 'var(--brand-text)' : 'var(--ink-secondary)' }}
          >
            <InfoIcon className="h-3.5 w-3.5" />
          </button>

          {open && (
            <div
              role="tooltip"
              className={`ceklahan-popover-enter fixed right-3 bottom-24 left-3 z-50 rounded-lg border p-2.5 text-[11px] leading-snug md:absolute md:bottom-full md:mb-1.5 md:w-52 ${
                isLeftColumn ? 'md:right-auto md:left-0' : 'md:right-0 md:left-auto'
              }`}
              style={{
                backgroundColor: 'var(--surface-elevated)',
                borderColor: 'var(--border-interactive)',
                boxShadow: 'var(--shadow-float)',
                color: 'var(--ink-secondary)',
              }}
            >
              <p className="font-semibold" style={{ color: 'var(--ink-primary)' }}>
                {metric.label}
              </p>
              <p className="mt-1">{indexScaleExplanation(metric)}</p>
              <p className="mt-1 text-[10px]">
                Skala: 0.00 Aman | 0.01-0.33 Rendah | 0.34-0.66 Sedang | 0.67-1.00 Tinggi
              </p>
              <a
                href={portalLink.href}
                target="_blank"
                rel="noopener noreferrer"
                title={portalLink.hint}
                onClick={() => {
                  if (!portalLink.supportsCoordinateDeepLink) {
                    copyCoordsBestEffort(lat, lng, metric.source, onNotify);
                  }
                }}
                className="mt-1.5 inline-flex items-center gap-1 font-semibold underline"
                style={{ color: 'var(--brand-text)' }}
              >
                <span>Buka {metric.source}</span>
                <ExternalIcon className="h-3 w-3" />
              </a>
            </div>
          )}
        </div>
      </div>

      {displayMode === 'circle' ? (
        <div className="mt-1 flex items-center justify-between gap-2">
          <SafetyRing metric={metric} />
          <div className="min-w-0 text-right">
            <span
              className="inline-flex items-center gap-1 rounded-[4px] px-1.5 py-0.5 text-[10px] font-semibold"
              style={{ backgroundColor: style.bg, color: style.ink }}
            >
              <RiskShapeIcon level={metric.level} className="h-2.5 w-2.5" />
              <span>{style.label}</span>
            </span>
            {metric.numericValue !== null && (
              <p className="font-mono-tabular mt-0.5 text-[10px]" style={{ color: 'var(--ink-secondary)' }}>
                Indeks {metric.numericValue.toFixed(2)}
              </p>
            )}
          </div>
        </div>
      ) : (
        <div className="mt-1 flex items-center justify-between gap-1">
          <span
            className="inline-flex items-center gap-1 rounded-[4px] px-1.5 py-0.5 text-[11px] font-semibold"
            style={{ backgroundColor: style.bg, color: style.ink }}
          >
            <RiskShapeIcon level={metric.level} className="h-3 w-3" />
            <span>{style.label}</span>
          </span>
          {metric.numericValue !== null && (
            <span
              className="font-mono-tabular text-xs font-bold"
              style={{ color: 'var(--ink-primary)' }}
            >
              {metric.numericValue.toFixed(2)}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

function HazardRow({
  metric,
  lat,
  lng,
  onNotify,
}: {
  metric: HazardMetric;
  lat: number;
  lng: number;
  onNotify?: (message: string) => void;
}) {
  const [showInfo, setShowInfo] = useState(false);
  const style = RISK_STYLES[metric.level];
  const portalLink = buildPortalLocationUrl(metric, lat, lng);

  return (
    <div className="hud-tile relative p-2">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h4 className="text-xs font-semibold" style={{ color: 'var(--ink-primary)' }}>
            {metric.label}
          </h4>
          <p className="mt-0.5 text-[11px] leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
            {metric.detail}
          </p>
        </div>
        <span
          className="inline-flex shrink-0 items-center gap-1 rounded-[4px] px-1.5 py-0.5 text-[11px] font-semibold"
          style={{ backgroundColor: style.bg, color: style.ink }}
        >
          <RiskShapeIcon level={metric.level} className="h-3 w-3" />
          <span>{style.label}</span>
        </span>
      </div>

      <div
        className="mt-2 flex items-center justify-between border-t pt-1.5 text-[11px]"
        style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-secondary)' }}
      >
        <span>Sumber: {metric.source}</span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowInfo((v) => !v)}
            aria-expanded={showInfo}
            aria-label={`Info sumber ${metric.label}`}
            className="inline-flex min-h-7 items-center gap-1 font-medium hover:underline"
            style={{ color: 'var(--brand-text)' }}
          >
            <InfoIcon className="h-3 w-3" />
            <span>Info</span>
          </button>
          <a
            href={portalLink.href}
            target="_blank"
            rel="noopener noreferrer"
            title={portalLink.hint}
            onClick={() => {
              if (!portalLink.supportsCoordinateDeepLink) {
                copyCoordsBestEffort(lat, lng, metric.source, onNotify);
              }
            }}
            className="inline-flex min-h-7 items-center gap-1 font-medium hover:underline"
            style={{ color: 'var(--brand-text)' }}
          >
            <span>Portal</span>
            <ExternalIcon className="h-3 w-3" />
          </a>
        </div>
      </div>

      {showInfo && (
        <p
          className="mt-1.5 text-[11px] leading-relaxed"
          style={{ color: 'var(--ink-secondary)' }}
        >
          Status upstream:{' '}
          <strong style={{ color: 'var(--ink-primary)' }}>
            {metric.status === 'ok' ? 'Aktif' : 'Tidak Tersedia (Degradasi Aman)'}
          </strong>
          . Data ditarik dari layanan publik {metric.source} dengan cache maks 24 jam.
        </p>
      )}
    </div>
  );
}

export function SummaryTab({
  data,
  score,
  weights,
  onChangeWeights,
  highlightedRedFlagId,
  onHighlightRedFlag,
  onNotify,
  modularCards = false,
  riskDisplayMode = 'standard',
}: SummaryTabProps) {
  const [priorityOpen, setPriorityOpen] = useState(false);

  const scoreTone =
    score.tier === 'tinggi'
      ? { bg: 'var(--status-low-bg)', ink: 'var(--status-low-ink)' }
      : score.tier === 'sedang'
        ? { bg: 'var(--status-mid-bg)', ink: 'var(--status-mid-ink)' }
        : score.tier === 'rendah'
          ? { bg: 'var(--status-high-bg)', ink: 'var(--status-high-ink)' }
          : { bg: 'var(--status-na-bg)', ink: 'var(--status-na-ink)' };

  const weightFields: Array<{ key: keyof ScoreWeights; label: string }> = [
    { key: 'bencana', label: 'Keamanan Bencana & Geologi' },
    { key: 'lingkungan', label: 'Lingkungan & Red Flags' },
    { key: 'aksesibilitas', label: 'Aksesibilitas & Transit' },
    { key: 'fisik', label: 'Fisik Lahan & Kualitas Udara' },
  ];

  const cardClass = modularCards
    ? 'hud-card p-2.5'
    : 'rounded-lg border p-2.5';

  const cardStyle = modularCards
    ? undefined
    : {
        backgroundColor: 'var(--surface-elevated)',
        borderColor: 'var(--border-subtle)',
      };

  return (
    <div className={modularCards ? 'space-y-2' : 'space-y-2.5'}>
      <section
        aria-label="Rincian Compatibility Score"
        className={cardClass}
        style={cardStyle}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h3 className="text-xs font-bold" style={{ color: 'var(--ink-primary)' }}>
              Rincian Skor Kecocokan
            </h3>
            <span
              className="rounded-[4px] px-1.5 py-0.5 text-[11px] font-semibold"
              style={{ backgroundColor: scoreTone.bg, color: scoreTone.ink }}
            >
              {score.verdict}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setPriorityOpen((v) => !v)}
            aria-expanded={priorityOpen}
            aria-label="Atur prioritas bobot skor"
            title="Atur Prioritas"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border transition-colors"
            style={{
              backgroundColor: priorityOpen ? 'var(--brand-core)' : 'var(--surface-recessed)',
              color: priorityOpen ? 'var(--brand-ink)' : 'var(--ink-primary)',
              borderColor: priorityOpen ? 'var(--brand-core)' : 'var(--border-subtle)',
            }}
          >
            <SlidersIcon className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-2 space-y-2">
          {score.subScores.map((sub) => (
            <div key={sub.key} className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-medium" style={{ color: 'var(--ink-secondary)' }}>
                  {sub.label}
                </span>
                <span
                  className="font-mono-tabular font-semibold"
                  style={{ color: 'var(--ink-primary)' }}
                >
                  {sub.available && sub.score !== null ? `${sub.score}/100` : 'Dikecualikan'}
                </span>
              </div>
              <div
                className="relative h-2 w-full overflow-hidden rounded-full"
                style={{
                  background: sub.available
                    ? 'linear-gradient(90deg, rgba(214,69,58,0.22) 0%, rgba(229,154,70,0.26) 52%, rgba(23,89,74,0.26) 100%)'
                    : 'var(--surface-recessed)',
                }}
              >
                <div
                  className="h-full rounded-full transition-all duration-150"
                  style={{
                    width: `${sub.available && sub.score !== null ? sub.score : 0}%`,
                    background:
                      sub.score === null
                        ? 'transparent'
                        : sub.score >= 75
                          ? 'linear-gradient(90deg, #D97724 0%, #24856E 100%)'
                          : sub.score >= 50
                            ? 'linear-gradient(90deg, #D6453A 0%, #E59A46 100%)'
                            : 'linear-gradient(90deg, #991B1B 0%, #DC2626 100%)',
                  }}
                />
              </div>
            </div>
          ))}
        </div>

        {priorityOpen && (
          <div className="hud-tile mt-2 space-y-2 p-2">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-semibold" style={{ color: 'var(--ink-primary)' }}>
                Bobot Prioritas (1 s.d. 5)
              </p>
              <button
                type="button"
                onClick={() => onChangeWeights(DEFAULT_SCORE_WEIGHTS)}
                className="min-h-7 text-[11px] font-semibold underline"
                style={{ color: 'var(--brand-text)' }}
              >
                Reset
              </button>
            </div>

            {weightFields.map((field) => (
              <div key={field.key} className="flex items-center justify-between gap-2.5">
                <label
                  htmlFor={`weight-${field.key}`}
                  className="flex-1 text-[11px]"
                  style={{ color: 'var(--ink-primary)' }}
                >
                  {field.label}
                </label>
                <input
                  id={`weight-${field.key}`}
                  type="range"
                  min={1}
                  max={5}
                  step={1}
                  value={weights[field.key]}
                  onChange={(e) =>
                    onChangeWeights({
                      ...weights,
                      [field.key]: Number(e.target.value),
                    })
                  }
                  className="ceklahan-range w-24"
                  style={
                    {
                      '--range-pct': `${((weights[field.key] - 1) / 4) * 100}%`,
                    } as React.CSSProperties
                  }
                />
                <span
                  className="font-mono-tabular w-4 text-right text-xs font-bold"
                  style={{ color: 'var(--brand-text)' }}
                >
                  {weights[field.key]}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section
        aria-label="Risiko Bencana Nasional"
        className={cardClass}
        style={cardStyle}
      >
        <div className="mb-2 flex items-center justify-between gap-2">
          <h3 className="text-xs font-bold" style={{ color: 'var(--ink-primary)' }}>
            Risiko Bencana
          </h3>
          <span className="text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
            InaRISK BNPB ({data.disasters.length})
          </span>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          {data.disasters.map((item, idx) => (
            <CompactDisasterTile
              key={item.key}
              metric={item}
              lat={data.coordinates.lat}
              lng={data.coordinates.lng}
              onNotify={onNotify}
              displayMode={riskDisplayMode}
              isLeftColumn={idx % 2 === 0}
            />
          ))}
        </div>
      </section>

      <section
        aria-label="Red Flags Lingkungan"
        className={cardClass}
        style={cardStyle}
      >
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-xs font-bold" style={{ color: 'var(--ink-primary)' }}>
            Red Flags Lingkungan (1 km)
          </h3>
          <span className="text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
            OSM
          </span>
        </div>

        {data.osm.status !== 'ok' ? (
          <p
            className="hud-tile p-2 text-xs"
            style={{ color: 'var(--ink-secondary)' }}
          >
            Data objek lingkungan OpenStreetMap sementara tidak tersedia (server Overpass sedang sibuk).
          </p>
        ) : data.osm.redFlags.length === 0 ? (
          <p
            className="rounded-md p-2 text-xs"
            style={{
              backgroundColor: 'var(--status-low-bg)',
              color: 'var(--status-low-ink)',
            }}
          >
            Tidak ditemukan red flags di radius 1 km (berdasarkan data OSM). Kelengkapan peta OSM dapat bervariasi antar wilayah.
          </p>
        ) : (
          <div className="space-y-1.5">
            {data.osm.redFlags.map((flag) => {
              const tone =
                flag.severity === 'bahaya'
                  ? { bg: 'var(--status-high-bg)', ink: 'var(--status-high-ink)', label: 'Rawan' }
                  : flag.severity === 'waspada'
                    ? { bg: 'var(--status-mid-bg)', ink: 'var(--status-mid-ink)', label: 'Waspada' }
                    : { bg: 'var(--status-na-bg)', ink: 'var(--status-na-ink)', label: 'Terpantau' };
              const isSelected = highlightedRedFlagId === flag.id;

              return (
                <button
                  key={flag.id}
                  type="button"
                  onClick={() => onHighlightRedFlag(flag)}
                  className="hud-tile flex min-h-10 w-full items-start justify-between gap-2 p-2 text-left transition-colors"
                  style={{
                    borderColor: isSelected ? 'var(--accent-core)' : undefined,
                  }}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="rounded px-1.5 py-0.5 text-[10px] font-semibold"
                        style={{ backgroundColor: tone.bg, color: tone.ink }}
                      >
                        {tone.label}
                      </span>
                      <span
                        className="truncate text-xs font-semibold"
                        style={{ color: 'var(--ink-primary)' }}
                      >
                        {flag.label}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
                      {flag.name ? `${flag.name} | ` : ''}
                      {flag.thresholdNote}. Klik untuk sorot.
                    </p>
                  </div>

                  <span
                    className="font-mono-tabular inline-flex shrink-0 items-center gap-1 text-xs font-semibold"
                    style={{ color: 'var(--ink-primary)' }}
                  >
                    <PinCrosshairIcon className="h-3.5 w-3.5" />
                    {formatDistance(flag.distanceMeters)}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      <section
        aria-label="Geologi, Pertanahan, dan Tata Ruang"
        className={cardClass}
        style={cardStyle}
      >
        <h3 className="mb-2 text-xs font-bold" style={{ color: 'var(--ink-primary)' }}>
          Geologi, Pertanahan &amp; Tata Ruang
        </h3>
        <div className="space-y-1.5">
          {data.geology.map((item) => (
            <HazardRow
              key={item.key}
              metric={item}
              lat={data.coordinates.lat}
              lng={data.coordinates.lng}
              onNotify={onNotify}
            />
          ))}
          {data.landAndZoning.map((item) => (
            <HazardRow
              key={item.key}
              metric={item}
              lat={data.coordinates.lat}
              lng={data.coordinates.lng}
              onNotify={onNotify}
            />
          ))}
        </div>
      </section>
    </div>
  );
}
