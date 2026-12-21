'use client';

import React, { useEffect, useRef, useState } from 'react';
import { CloseIcon, SearchIcon } from './Icons';

export interface GeocodeHit {
  id: string;
  label: string;
  shortLabel?: string;
  subtitle?: string;
  categoryLabel?: string;
  lat: number;
  lng: number;
  type: string;
  isArea?: boolean;
  bbox?: [number, number, number, number] | null;
}

interface SearchBoxProps {
  inputId: string;
  onSelectResult: (lat: number, lng: number, label: string, hit?: GeocodeHit) => void;
  placeholder?: string;
  seamless?: boolean;
}

export function SearchBox({
  inputId,
  onSelectResult,
  placeholder = 'Cari provinsi, kota, desa, alamat...',
  seamless = false,
}: SearchBoxProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<GeocodeHit[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchedQuery, setSearchedQuery] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [highlightIndex, setHighlightIndex] = useState(-1);

  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setSearchedQuery('');
      setErrorMsg(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setErrorMsg(null);
      try {
        const res = await fetch(`/api/geocode?q=${encodeURIComponent(trimmed)}`, {
          signal: controller.signal,
        });
        const data = (await res.json()) as { results?: GeocodeHit[]; error?: string };
        setSearchedQuery(trimmed);
        if (!res.ok) {
          setResults([]);
          setErrorMsg(data.error || 'Pencarian alamat sedang tidak tersedia.');
        } else {
          setResults(data.results ?? []);
          setDropdownOpen(true);
          setHighlightIndex(-1);
        }
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setErrorMsg('Gagal menghubungi layanan pencarian alamat.');
          setResults([]);
        }
      } finally {
        setLoading(false);
      }
    }, 320);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  function pickResult(hit: GeocodeHit) {
    const display = hit.shortLabel || hit.label.split(',')[0] || hit.label;
    setQuery(display);
    setDropdownOpen(false);
    onSelectResult(hit.lat, hit.lng, hit.label, hit);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Escape') {
      setDropdownOpen(false);
      return;
    }
    if (!dropdownOpen || results.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightIndex((prev) => (prev + 1) % results.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightIndex((prev) => (prev <= 0 ? results.length - 1 : prev - 1));
    } else if (e.key === 'Enter' && highlightIndex >= 0) {
      e.preventDefault();
      const target = results[highlightIndex];
      if (target) pickResult(target);
    }
  }

  return (
    <div ref={containerRef} className="relative w-full">
      <label htmlFor={inputId} className="sr-only">
        Cari provinsi, kota, kecamatan, desa, atau alamat di Indonesia
      </label>
      <span
        className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2"
        style={{ color: 'var(--ink-secondary)' }}
      >
        <SearchIcon className="h-4 w-4" />
      </span>
      <input
        id={inputId}
        type="search"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setDropdownOpen(true);
        }}
        onFocus={() => {
          if (results.length > 0 || errorMsg) setDropdownOpen(true);
        }}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        autoComplete="off"
        className={`w-full pr-9 pl-9 text-sm ${
          seamless ? 'h-10 rounded-md border-0' : 'h-11 rounded-md border'
        }`}
        style={{
          backgroundColor: seamless ? 'var(--surface-recessed)' : 'var(--surface-elevated)',
          borderColor: seamless ? 'transparent' : 'var(--border-interactive)',
          color: 'var(--ink-primary)',
        }}
      />
      {query && (
        <button
          type="button"
          onClick={() => {
            setQuery('');
            setResults([]);
            setErrorMsg(null);
            setDropdownOpen(false);
          }}
          aria-label="Hapus pencarian"
          className="absolute top-1/2 right-1 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md"
          style={{ color: 'var(--ink-secondary)' }}
        >
          <CloseIcon className="h-4 w-4" />
        </button>
      )}

      {dropdownOpen && (loading || errorMsg || results.length > 0 || query.trim().length >= 2) && (
        <div
          role="listbox"
          aria-label="Hasil pencarian lokasi"
          className="ceklahan-popover-enter absolute top-full right-0 left-0 z-50 mt-1.5 max-h-80 overflow-y-auto rounded-lg border p-1 ceklahan-scroll"
          style={{
            backgroundColor: 'var(--surface-primary)',
            borderColor: 'var(--border-subtle)',
            boxShadow: 'var(--shadow-float)',
          }}
        >
          {loading && (
            <p className="px-3 py-2.5 text-xs" style={{ color: 'var(--ink-secondary)' }}>
              Mencari provinsi, kota, desa, dan alamat...
            </p>
          )}
          {!loading && errorMsg && (
            <p className="px-3 py-2.5 text-xs" style={{ color: 'var(--status-high-ink)' }}>
              {errorMsg}
            </p>
          )}
          {!loading &&
            !errorMsg &&
            results.length === 0 &&
            query.trim().length >= 2 &&
            searchedQuery === query.trim() && (
            <p className="px-3 py-2.5 text-xs" style={{ color: 'var(--ink-secondary)' }}>
              Lokasi tidak ditemukan. Coba tambah nama kecamatan atau kabupaten, atau klik langsung pada peta.
            </p>
          )}
          {!loading &&
            results.map((hit, idx) => (
              <button
                key={hit.id}
                type="button"
                role="option"
                aria-selected={idx === highlightIndex}
                onClick={() => pickResult(hit)}
                className="flex min-h-11 w-full flex-col items-start rounded-md px-2.5 py-1.5 text-left transition-colors"
                style={{
                  backgroundColor:
                    idx === highlightIndex ? 'var(--brand-soft)' : 'transparent',
                  color: 'var(--ink-primary)',
                }}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="truncate text-xs font-semibold">
                    {hit.shortLabel || hit.label.split(',')[0]}
                  </span>
                  {hit.categoryLabel && (
                    <span
                      className="shrink-0 rounded-[4px] px-1.5 py-0.5 text-[10px] font-semibold"
                      style={{
                        backgroundColor: 'var(--surface-recessed)',
                        color: 'var(--ink-secondary)',
                      }}
                    >
                      {hit.categoryLabel}
                    </span>
                  )}
                </div>
                {hit.subtitle && (
                  <span
                    className="mt-0.5 line-clamp-1 text-[11px]"
                    style={{ color: 'var(--ink-secondary)' }}
                  >
                    {hit.subtitle}
                  </span>
                )}
              </button>
            ))}
        </div>
      )}
    </div>
  );
}
