'use client';

import React, { useEffect, useRef, useState } from 'react';
import type { BasemapId } from './LayerControlDrawer';

interface BasemapThumbnailSwitcherProps {
  basemap: BasemapId;
  onChangeBasemap: (id: BasemapId) => void;
}

const BASEMAP_TILES: Array<{ id: BasemapId; label: string; ariaTitle: string }> = [
  { id: 'osm', label: 'Terang', ariaTitle: 'Peta Jalan (Terang / OSM)' },
  { id: 'satellite', label: 'Satelit', ariaTitle: 'Citra Satelit (Esri)' },
  { id: 'dark', label: 'Gelap', ariaTitle: 'Peta Gelap (OSM)' },
];

function BasemapPreviewArt({ id }: { id: BasemapId }) {
  if (id === 'osm') {
    return (
      <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
        <rect width="64" height="64" fill="#EFECE4" />
        <rect x="4" y="6" width="20" height="16" rx="3" fill="#CBE6BE" />
        <rect x="42" y="38" width="18" height="20" rx="3" fill="#DCE8D4" />
        <rect x="8" y="34" width="14" height="10" rx="1.5" fill="#DFD9CE" />
        <rect x="28" y="10" width="12" height="10" rx="1.5" fill="#DFD9CE" />
        <path
          d="M52 -2 C46 14, 34 18, 36 34 C38 46, 26 52, 22 66"
          fill="none"
          stroke="#7CB7EC"
          strokeWidth="5.5"
          strokeLinecap="round"
        />
        <path d="M-2 26 L66 18" stroke="#FFFFFF" strokeWidth="4.5" />
        <path d="M22 -2 L28 66" stroke="#FFFFFF" strokeWidth="4" />
        <path d="M-2 50 L66 42" stroke="#F6C36B" strokeWidth="4.2" />
        <path d="M-2 50 L66 42" stroke="#FCE3B4" strokeWidth="2" />
      </svg>
    );
  }

  if (id === 'satellite') {
    return (
      <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
        <rect width="64" height="64" fill="#1F3628" />
        <path d="M0 0 H36 L26 30 L0 26 Z" fill="#2A4A35" />
        <path d="M34 26 L64 20 V64 H28 Z" fill="#243E2D" />
        <rect x="10" y="32" width="12" height="8" rx="1" fill="#6F6559" />
        <rect x="24" y="36" width="9" height="7" rx="1" fill="#8A7662" />
        <rect x="42" y="10" width="14" height="9" rx="1" fill="#5D564E" />
        <rect x="46" y="42" width="11" height="8" rx="1" fill="#776B5E" />
        <path
          d="M46 -2 C40 16, 30 22, 32 36 C34 48, 22 54, 18 66"
          fill="none"
          stroke="#193A4E"
          strokeWidth="6"
          strokeLinecap="round"
        />
        <path d="M-2 46 L66 36" stroke="#B7AEA2" strokeWidth="2" strokeOpacity="0.65" />
        <path d="M18 -2 L26 66" stroke="#B7AEA2" strokeWidth="1.6" strokeOpacity="0.55" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
      <rect width="64" height="64" fill="#13171C" />
      <rect x="4" y="6" width="19" height="15" rx="3" fill="#16241D" />
      <rect x="8" y="33" width="13" height="10" rx="1.5" fill="#1E252E" />
      <rect x="29" y="9" width="11" height="10" rx="1.5" fill="#1E252E" />
      <rect x="44" y="38" width="14" height="16" rx="1.5" fill="#1E252E" />
      <path
        d="M52 -2 C46 14, 34 18, 36 34 C38 46, 26 52, 22 66"
        fill="none"
        stroke="#3488D6"
        strokeWidth="4.8"
        strokeLinecap="round"
      />
      <path d="M-2 26 L66 18" stroke="#3B4755" strokeWidth="3.2" />
      <path d="M22 -2 L28 66" stroke="#3B4755" strokeWidth="3" />
      <path d="M-2 50 L66 42" stroke="#64788F" strokeWidth="3.8" />
    </svg>
  );
}

export function BasemapThumbnailSwitcher({
  basemap,
  onChangeBasemap,
}: BasemapThumbnailSwitcherProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function handleOutside(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const activeTile = BASEMAP_TILES.find((t) => t.id === basemap) ?? BASEMAP_TILES[0];
  const otherTiles = BASEMAP_TILES.filter((t) => t.id !== activeTile.id);

  return (
    <div
      ref={rootRef}
      className="pointer-events-auto absolute top-3 right-3 z-30 hidden md:block"
    >
      <div
        className="w-[58px] rounded-lg border p-1 transition-colors duration-200"
        style={{
          backgroundColor: 'var(--surface-primary)',
          borderColor: open ? 'var(--border-interactive)' : 'var(--border-subtle)',
          boxShadow: 'var(--shadow-float)',
        }}
      >
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-haspopup="menu"
          aria-label={`Pilih gaya peta dasar (aktif: ${activeTile.ariaTitle})`}
          title={`Gaya Peta: ${activeTile.ariaTitle}`}
          className="group flex w-full flex-col items-center rounded-md"
        >
          <span
            className="block h-12 w-12 overflow-hidden rounded-md border-2 transition-transform duration-150 group-hover:scale-[1.03] group-active:scale-[0.98]"
            style={{
              borderColor: open ? 'var(--brand-text)' : 'var(--border-interactive)',
            }}
          >
            <BasemapPreviewArt id={activeTile.id} />
          </span>
          <span
            className={`overflow-hidden text-[10px] font-semibold leading-tight transition-all duration-200 ${
              open ? 'mt-1 max-h-4 opacity-100' : 'mt-0 max-h-0 opacity-0'
            }`}
            style={{ color: 'var(--brand-text)' }}
          >
            {activeTile.label}
          </span>
        </button>

        <div
          role="menu"
          aria-label="Pilihan gaya peta dasar"
          aria-hidden={!open}
          className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
            open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
          }`}
        >
          <div className="overflow-hidden">
            <div
              className="mx-auto my-2 h-px w-8"
              style={{ backgroundColor: 'var(--border-subtle)' }}
              aria-hidden="true"
            />
            <div className="flex flex-col items-center gap-2">
              {otherTiles.map((tile, idx) => (
                <button
                  key={tile.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={false}
                  tabIndex={open ? 0 : -1}
                  onClick={() => {
                    onChangeBasemap(tile.id);
                    setOpen(false);
                  }}
                  aria-label={tile.ariaTitle}
                  title={tile.ariaTitle}
                  className="group flex w-full flex-col items-center rounded-md transition-all duration-200 ease-out"
                  style={{
                    transitionDelay: open ? `${idx * 40}ms` : '0ms',
                    transform: open ? 'translateY(0px)' : 'translateY(-6px)',
                    opacity: open ? 1 : 0,
                  }}
                >
                  <span
                    className="block h-12 w-12 overflow-hidden rounded-md border-2 transition-transform duration-150 group-hover:scale-[1.03] group-active:scale-[0.98]"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <BasemapPreviewArt id={tile.id} />
                  </span>
                  <span
                    className="mt-1 text-[10px] font-semibold leading-tight"
                    style={{ color: 'var(--ink-secondary)' }}
                  >
                    {tile.label}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
