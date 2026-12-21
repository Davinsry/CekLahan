'use client';

import React from 'react';
import type {
  CommunityNoteItem,
  CompatibilityScoreResult,
  InspectResponse,
  RedFlagItem,
  RiskDisplayMode,
  ScoreWeights,
} from '@/lib/types';
import type { IsochroneMode } from '@/lib/upstream/isochrone';
import { CheckIcon, PaperPlaneIcon, TrashIcon } from './Icons';
import { SummaryTab } from './tabs/SummaryTab';
import { EnvironmentTab } from './tabs/EnvironmentTab';
import { TaxRegionTab } from './tabs/TaxRegionTab';
import { CommunityNotesTab } from './tabs/CommunityNotesTab';

export type PanelTabId = 'ringkasan' | 'lingkungan' | 'pajak' | 'catatan';

export interface LocationContentProps {
  selectedCoords: { lat: number; lng: number };
  loading: boolean;
  error: string | null;
  data: InspectResponse | null;
  score: CompatibilityScoreResult | null;
  weights: ScoreWeights;
  onChangeWeights: (next: ScoreWeights) => void;
  activeTab: PanelTabId;
  onChangeTab: (tab: PanelTabId) => void;
  onClearSelection: () => void;
  onRetry: () => void;
  onCopyShareLink: () => void;
  linkCopied?: boolean;
  riskDisplayMode?: RiskDisplayMode;
  onNoteCreated?: (note: CommunityNoteItem) => void;
  onNoteDeleted?: (noteId: string) => void;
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
  { id: 'pajak', label: 'Pajak & Daerah' },
  { id: 'catatan', label: 'Catatan Warga' },
];

export function LocationContent({
  selectedCoords,
  loading,
  error,
  data,
  score,
  weights,
  onChangeWeights,
  activeTab,
  onChangeTab,
  onClearSelection,
  onRetry,
  onCopyShareLink,
  linkCopied = false,
  riskDisplayMode = 'standard',
  onNoteCreated,
  onNoteDeleted,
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
}: LocationContentProps) {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div
        className="flex items-start justify-between gap-2 border-b px-3 py-2"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <div className="min-w-0 flex-1">
          <h2
            className="line-clamp-2 text-sm font-bold leading-snug"
            style={{ color: 'var(--ink-primary)' }}
          >
            {loading
              ? 'Memeriksa kondisi lokasi...'
              : data?.adminArea.displayName || 'Titik Terpilih'}
          </h2>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <span
              className="font-mono-tabular text-xs font-medium"
              style={{ color: 'var(--ink-secondary)' }}
            >
              {selectedCoords.lat.toFixed(5)}, {selectedCoords.lng.toFixed(5)}
            </span>
            {!loading && score && score.total !== null && (
              <span
                className="font-mono-tabular rounded px-1.5 py-0.5 text-[11px] font-bold"
                style={{
                  backgroundColor: 'var(--brand-soft)',
                  color: 'var(--brand-soft-ink)',
                }}
              >
                Skor {score.total}/100
              </span>
            )}
            {data?.cache.spatialHit && (
              <span
                className="rounded px-1.5 py-0.5 text-[10px] font-semibold"
                style={{
                  backgroundColor: 'var(--brand-soft)',
                  color: 'var(--brand-soft-ink)',
                }}
              >
                Cache Spasial
              </span>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={onCopyShareLink}
            aria-label={linkCopied ? 'Link lokasi berhasil disalin' : 'Salin link lokasi ini'}
            title={linkCopied ? 'Link berhasil disalin' : 'Salin Link Lokasi'}
            className="flex h-10 w-10 items-center justify-center rounded-md transition-all duration-200 active:scale-95"
            style={{
              backgroundColor: linkCopied ? '#86EFAC' : '#2563EB',
              color: linkCopied ? '#064E3B' : '#FFFFFF',
            }}
          >
            {linkCopied ? (
              <span key="check" className="ceklahan-icon-pop flex items-center justify-center">
                <CheckIcon className="h-4 w-4" />
              </span>
            ) : (
              <span key="plane" className="ceklahan-icon-pop flex items-center justify-center">
                <PaperPlaneIcon className="h-4 w-4" />
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={onClearSelection}
            aria-label="Hapus titik terpilih"
            title="Hapus titik terpilih"
            className="flex h-10 w-10 items-center justify-center rounded-md border transition-colors hover:opacity-90"
            style={{
              backgroundColor: 'var(--status-high-bg)',
              borderColor: 'var(--status-high-ink)',
              color: 'var(--status-high-ink)',
            }}
          >
            <TrashIcon className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div
        role="tablist"
        aria-label="Kategori informasi lokasi"
        className="grid grid-cols-4 border-b px-2 pt-1.5"
        style={{ borderColor: 'var(--border-subtle)' }}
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
              className="min-h-11 border-b-2 px-1.5 text-center text-[11px] font-semibold transition-colors sm:text-xs"
              style={{
                borderColor: active ? 'var(--brand-text)' : 'transparent',
                color: active ? 'var(--brand-text)' : 'var(--ink-secondary)',
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div className="flex-1 overflow-y-auto p-2.5 ceklahan-scroll">
        {loading && (
          <div className="space-y-3" aria-busy="true">
            <p className="text-xs font-medium" style={{ color: 'var(--ink-secondary)' }}>
              Mengambil data InaRISK BNPB, Badan Geologi ESDM, elevasi, kualitas udara, dan objek OSM sekitar...
            </p>
            <div
              className="h-28 animate-pulse rounded-xl"
              style={{ backgroundColor: 'var(--surface-recessed)' }}
            />
            <div
              className="h-20 animate-pulse rounded-xl"
              style={{ backgroundColor: 'var(--surface-recessed)' }}
            />
            <div
              className="h-20 animate-pulse rounded-xl"
              style={{ backgroundColor: 'var(--surface-recessed)' }}
            />
          </div>
        )}

        {!loading && error && (
          <div
            className="rounded-xl border p-4"
            style={{
              backgroundColor: 'var(--status-high-bg)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--status-high-ink)',
            }}
          >
            <p className="text-xs font-bold">Inspeksi lokasi tidak dapat diproses</p>
            <p className="mt-1 text-xs leading-relaxed">{error}</p>
            <button
              type="button"
              onClick={onRetry}
              className="mt-3 min-h-11 rounded-lg px-4 text-xs font-semibold"
              style={{
                backgroundColor: 'var(--brand-core)',
                color: 'var(--brand-ink)',
              }}
            >
              Coba Lagi
            </button>
          </div>
        )}

        {!loading && !error && data && score && (
          <>
            {activeTab === 'ringkasan' && (
              <SummaryTab
                data={data}
                score={score}
                weights={weights}
                onChangeWeights={onChangeWeights}
                highlightedRedFlagId={highlightedRedFlagId}
                onHighlightRedFlag={onHighlightRedFlag}
                onNotify={onNotify}
                riskDisplayMode={riskDisplayMode}
              />
            )}
            {activeTab === 'lingkungan' && (
              <EnvironmentTab
                data={data}
                isochroneActive={isochroneActive}
                isochroneLoading={isochroneLoading}
                isochroneMode={isochroneMode}
                isochroneError={isochroneError}
                onChangeIsochroneMode={onChangeIsochroneMode}
                onToggleIsochrone={onToggleIsochrone}
                onFocusPoint={onFocusPoint}
              />
            )}
            {activeTab === 'pajak' && (
              <TaxRegionTab data={data} githubRepoUrl={githubRepoUrl} />
            )}
            {activeTab === 'catatan' && (
              <CommunityNotesTab
                data={data}
                githubRepoUrl={githubRepoUrl}
                onFocusNote={onFocusNote}
                onNoteCreated={onNoteCreated}
                onNoteDeleted={onNoteDeleted}
                onNotify={onNotify}
              />
            )}
          </>
        )}
      </div>

      <footer
        className="border-t px-4 py-2.5 text-[11px] leading-snug"
        style={{
          backgroundColor: 'var(--surface-recessed)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--ink-secondary)',
        }}
      >
        <strong style={{ color: 'var(--ink-primary)' }}>Disclaimer: </strong>
        Data hanya untuk referensi awal, bukan dasar hukum transaksi. Verifikasi sertifikat dan pajak resmi tetap dilakukan melalui BPN, PPAT/Notaris, dan Bapenda setempat.
      </footer>
    </div>
  );
}
