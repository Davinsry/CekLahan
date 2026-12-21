'use client';

import React from 'react';
import { CekLahanMark, LayersIcon, MoonIcon, SettingsIcon, SunIcon } from './Icons';
import { SearchBox, type GeocodeHit } from './SearchBox';

interface TopSearchBarProps {
  activeLayerCount: number;
  layerDrawerOpen: boolean;
  mobileDrawerTab?: 'layers' | 'settings';
  onToggleLayerDrawer: () => void;
  onOpenMobileSettings: () => void;
  onSelectSearchResult: (lat: number, lng: number, label: string, hit?: GeocodeHit) => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}

// Top bar khusus layar mobile (< md); desktop memakai DesktopTopCommandBar.
export function TopSearchBar({
  activeLayerCount,
  layerDrawerOpen,
  mobileDrawerTab = 'layers',
  onToggleLayerDrawer,
  onOpenMobileSettings,
  onSelectSearchResult,
  theme,
  onToggleTheme,
}: TopSearchBarProps) {
  return (
    <header className="pointer-events-none fixed top-3 right-3 left-3 z-30 flex flex-col gap-2 md:hidden">
      <div
        className="pointer-events-auto flex items-center gap-2 rounded-lg border p-1.5"
        style={{
          backgroundColor: 'var(--surface-primary)',
          borderColor: 'var(--border-subtle)',
          boxShadow: 'var(--shadow-float)',
        }}
      >
        <div className="flex shrink-0 items-center gap-1.5 px-1">
          <span style={{ color: 'var(--brand-text)' }}>
            <CekLahanMark className="h-7 w-7" />
          </span>
          <span
            className="text-sm font-bold tracking-tight"
            style={{ color: 'var(--ink-primary)' }}
          >
            CekLahan
          </span>
        </div>

        <div className="min-w-0 flex-1">
          <SearchBox
            inputId="ceklahan-mobile-search"
            onSelectResult={onSelectSearchResult}
          />
        </div>
      </div>

      <div className="pointer-events-auto flex items-center gap-1.5">
        <button
          type="button"
          onClick={onToggleLayerDrawer}
          aria-expanded={layerDrawerOpen && mobileDrawerTab === 'layers'}
          aria-controls="layer-control-drawer"
          className="flex min-h-11 items-center gap-2 rounded-lg border px-3 text-xs font-semibold transition-colors"
          style={{
            backgroundColor:
              layerDrawerOpen && mobileDrawerTab === 'layers'
                ? 'var(--brand-core)'
                : 'var(--surface-primary)',
            color:
              layerDrawerOpen && mobileDrawerTab === 'layers'
                ? 'var(--brand-ink)'
                : 'var(--ink-primary)',
            borderColor:
              layerDrawerOpen && mobileDrawerTab === 'layers'
                ? 'var(--brand-core)'
                : 'var(--border-subtle)',
            boxShadow: 'var(--shadow-float)',
          }}
        >
          <LayersIcon className="h-4 w-4" />
          <span>Layer &amp; Peta</span>
          {activeLayerCount > 0 && (
            <span
              className="font-mono-tabular rounded px-1.5 py-0.5 text-[11px] font-semibold"
              style={{
                backgroundColor:
                  layerDrawerOpen && mobileDrawerTab === 'layers'
                    ? 'rgba(255,255,255,0.2)'
                    : 'var(--brand-soft)',
                color:
                  layerDrawerOpen && mobileDrawerTab === 'layers'
                    ? 'var(--brand-ink)'
                    : 'var(--brand-soft-ink)',
              }}
            >
              {activeLayerCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={onOpenMobileSettings}
          aria-expanded={layerDrawerOpen && mobileDrawerTab === 'settings'}
          aria-label="Buka pengaturan dan legenda"
          title="Setelan"
          className="flex min-h-11 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors"
          style={{
            backgroundColor:
              layerDrawerOpen && mobileDrawerTab === 'settings'
                ? 'var(--brand-core)'
                : 'var(--surface-primary)',
            color:
              layerDrawerOpen && mobileDrawerTab === 'settings'
                ? 'var(--brand-ink)'
                : 'var(--ink-primary)',
            borderColor:
              layerDrawerOpen && mobileDrawerTab === 'settings'
                ? 'var(--brand-core)'
                : 'var(--border-subtle)',
            boxShadow: 'var(--shadow-float)',
          }}
        >
          <SettingsIcon className="h-4 w-4" />
          <span>Setelan</span>
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === 'light' ? 'Aktifkan mode gelap' : 'Aktifkan mode terang'}
          title={theme === 'light' ? 'Mode Gelap' : 'Mode Terang'}
          className="flex min-h-11 min-w-11 items-center justify-center rounded-lg border transition-colors"
          style={{
            backgroundColor: 'var(--surface-primary)',
            color: 'var(--ink-primary)',
            borderColor: 'var(--border-subtle)',
            boxShadow: 'var(--shadow-float)',
          }}
        >
          {theme === 'light' ? <MoonIcon className="h-4 w-4" /> : <SunIcon className="h-4 w-4" />}
        </button>
      </div>
    </header>
  );
}
