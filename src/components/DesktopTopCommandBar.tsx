'use client';

import React from 'react';
import { CheckIcon, PaperPlaneIcon } from './Icons';
import { SearchBox } from './SearchBox';
import type { GeocodeHit } from './SearchBox';

interface DesktopTopCommandBarProps {
  onSelectSearchResult: (lat: number, lng: number, label: string, hit?: GeocodeHit) => void;
  linkCopied: boolean;
  onCopyShareLink: () => void;
}

export function DesktopTopCommandBar({
  onSelectSearchResult,
  linkCopied,
  onCopyShareLink,
}: DesktopTopCommandBarProps) {
  return (
    <header className="pointer-events-none absolute top-3 right-[82px] left-[84px] z-30 hidden justify-center md:flex lg:right-0 lg:left-[72px]">
      <div
        className="pointer-events-auto relative flex items-center gap-1 rounded-lg border p-1"
        style={{
          backgroundColor: 'var(--surface-primary)',
          borderColor: 'var(--border-subtle)',
          boxShadow: 'var(--shadow-float)',
        }}
      >
        <div className="w-[180px] lg:w-[210px] xl:w-[260px] 2xl:w-[300px]">
          <SearchBox
            inputId="ceklahan-desktop-search"
            onSelectResult={onSelectSearchResult}
            placeholder="Cari provinsi, kota, desa, alamat..."
            seamless
          />
        </div>

        <div
          className="h-6 w-px shrink-0"
          style={{ backgroundColor: 'var(--border-subtle)' }}
          aria-hidden="true"
        />

        <button
          type="button"
          onClick={onCopyShareLink}
          aria-label={linkCopied ? 'Link lokasi berhasil disalin' : 'Salin link lokasi'}
          title={linkCopied ? 'Link berhasil disalin' : 'Salin Link Lokasi'}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md transition-all duration-200 active:scale-95"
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
      </div>
    </header>
  );
}
