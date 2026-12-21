'use client';

import React, { useEffect, useState } from 'react';
import { LocationContent, type LocationContentProps } from './LocationContent';

export type { PanelTabId } from './LocationContent';

interface LocationPanelProps extends Omit<LocationContentProps, 'selectedCoords' | 'onClearSelection'> {
  selectedCoords: { lat: number; lng: number } | null;
  onClose: () => void;
}

// Bottom-sheet inspeksi lokasi khusus layar mobile (< md); desktop memakai FloatingCardStack.
export function LocationPanel({
  selectedCoords,
  onClose,
  ...rest
}: LocationPanelProps) {
  const [mobileExpanded, setMobileExpanded] = useState(false);

  useEffect(() => {
    if (!selectedCoords) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && window.innerWidth < 768) onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedCoords, onClose]);

  if (!selectedCoords) return null;

  return (
    <aside
      aria-label="Panel Ringkasan Inspeksi Lokasi"
      className={`fixed right-0 bottom-0 left-0 z-30 flex flex-col rounded-t-lg border transition-all duration-150 md:hidden ${
        mobileExpanded ? 'h-[calc(100dvh-136px)]' : 'h-[50dvh]'
      }`}
      style={{
        backgroundColor: 'var(--surface-primary)',
        borderColor: 'var(--border-subtle)',
        boxShadow: 'var(--shadow-float)',
      }}
    >
      <div className="flex items-center justify-center pt-2">
        <button
          type="button"
          onClick={() => setMobileExpanded((v) => !v)}
          aria-label={mobileExpanded ? 'Perkecil panel lokasi' : 'Perluas panel lokasi'}
          className="flex min-h-8 items-center gap-2 rounded-full px-4 py-1 text-[11px] font-semibold"
          style={{
            backgroundColor: 'var(--surface-recessed)',
            color: 'var(--ink-secondary)',
          }}
        >
          <span
            className="h-1 w-8 rounded-full"
            style={{ backgroundColor: 'var(--border-interactive)' }}
          />
          <span>{mobileExpanded ? 'Perkecil' : 'Perluas'}</span>
        </button>
      </div>

      <LocationContent
        selectedCoords={selectedCoords}
        onClearSelection={onClose}
        {...rest}
      />
    </aside>
  );
}
