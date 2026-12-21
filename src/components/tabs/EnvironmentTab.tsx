'use client';

import React, { useState } from 'react';
import type { FacilityCategory, InspectResponse } from '@/lib/types';
import type { IsochroneMode } from '@/lib/upstream/isochrone';
import { formatDistance } from '@/lib/geo';
import { RouteIsochroneIcon, TrainIcon } from '../Icons';

const FACILITY_FILTERS: Array<{ id: 'all' | FacilityCategory; label: string }> = [
  { id: 'all', label: 'Semua' },
  { id: 'kereta', label: 'Kereta/Rel' },
  { id: 'transportasi', label: 'Bus/Terminal' },
  { id: 'kesehatan', label: 'Kesehatan' },
  { id: 'pendidikan', label: 'Sekolah' },
  { id: 'belanja', label: 'Pasar' },
  { id: 'ibadah', label: 'Ibadah' },
];

interface EnvironmentTabProps {
  data: InspectResponse;
  isochroneActive: boolean;
  isochroneLoading: boolean;
  isochroneMode: IsochroneMode;
  isochroneError: string | null;
  onChangeIsochroneMode: (mode: IsochroneMode) => void;
  onToggleIsochrone: () => void;
  onFocusPoint: (lat: number, lng: number) => void;
  modularCards?: boolean;
}

export function EnvironmentTab({
  data,
  isochroneActive,
  isochroneLoading,
  isochroneMode,
  isochroneError,
  onChangeIsochroneMode,
  onToggleIsochrone,
  onFocusPoint,
  modularCards = false,
}: EnvironmentTabProps) {
  const { environment, osm } = data;
  const [facilityFilter, setFacilityFilter] = useState<'all' | FacilityCategory>('all');
  const railStations = osm.facilities.filter((f) => f.category === 'kereta');
  const filteredFacilities =
    facilityFilter === 'all'
      ? osm.facilities
      : osm.facilities.filter((f) => f.category === facilityFilter);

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
        aria-label="Fisik Lahan dan Iklim Mikro"
        className={cardClass}
        style={cardStyle}
      >
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-xs font-bold" style={{ color: 'var(--ink-primary)' }}>
            Fisik & Iklim Mikro
          </h3>
          <span className="text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
            Open-Meteo
          </span>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <div className="hud-tile p-2">
            <p className="text-[11px] font-medium" style={{ color: 'var(--ink-secondary)' }}>
              Elevasi
            </p>
            {environment.elevationStatus === 'ok' && environment.elevationMeters !== null ? (
              <>
                <p
                  className="font-mono-tabular mt-1 text-lg font-bold tracking-tight"
                  style={{ color: 'var(--ink-primary)' }}
                >
                  {environment.elevationMeters} <span className="text-xs font-medium">mdpl</span>
                </p>
                <p className="mt-0.5 text-[10px]" style={{ color: 'var(--ink-secondary)' }}>
                  {environment.elevationMeters <= 10
                    ? 'Dataran rendah / pesisir'
                    : environment.elevationMeters <= 200
                      ? 'Dataran rendah-sedang'
                      : 'Dataran tinggi'}
                </p>
              </>
            ) : (
              <p className="mt-1 text-xs" style={{ color: 'var(--ink-secondary)' }}>
                Tidak tersedia
              </p>
            )}
          </div>

          <div className="hud-tile p-2">
            <p className="text-[11px] font-medium" style={{ color: 'var(--ink-secondary)' }}>
              Lereng (Slope)
            </p>
            {environment.elevationStatus === 'ok' && environment.slopePercent !== null ? (
              <>
                <p
                  className="font-mono-tabular mt-1 text-lg font-bold tracking-tight"
                  style={{ color: 'var(--ink-primary)' }}
                >
                  {environment.slopePercent}%
                </p>
                <p className="mt-0.5 text-[10px] font-semibold" style={{ color: 'var(--brand-text)' }}>
                  {environment.slopeLabel} ({environment.slopeDegrees}&deg;)
                </p>
              </>
            ) : (
              <p className="mt-1 text-xs" style={{ color: 'var(--ink-secondary)' }}>
                Tidak tersedia
              </p>
            )}
          </div>

          <div className="hud-tile p-2">
            <p className="text-[11px] font-medium" style={{ color: 'var(--ink-secondary)' }}>
              Kualitas Udara
            </p>
            {environment.airQualityStatus === 'ok' && environment.aqi !== null ? (
              <>
                <p
                  className="font-mono-tabular mt-1 text-lg font-bold tracking-tight"
                  style={{ color: 'var(--ink-primary)' }}
                >
                  {environment.aqi}{' '}
                  <span className="text-[11px] font-medium" style={{ color: 'var(--ink-secondary)' }}>
                    AQI
                  </span>
                </p>
                <p className="mt-0.5 text-[10px]" style={{ color: 'var(--ink-secondary)' }}>
                  {environment.aqiLabel} | PM2.5: {environment.pm25 ?? '-'}
                </p>
              </>
            ) : (
              <p className="mt-1 text-xs" style={{ color: 'var(--ink-secondary)' }}>
                Tidak tersedia
              </p>
            )}
          </div>

          <div className="hud-tile p-2">
            <p className="text-[11px] font-medium" style={{ color: 'var(--ink-secondary)' }}>
              Cuaca (30 Hari)
            </p>
            {environment.weatherStatus === 'ok' && environment.currentTempC !== null ? (
              <>
                <p
                  className="font-mono-tabular mt-1 text-lg font-bold tracking-tight"
                  style={{ color: 'var(--ink-primary)' }}
                >
                  {environment.currentTempC}&deg;C
                </p>
                <p className="font-mono-tabular mt-0.5 text-[10px]" style={{ color: 'var(--ink-secondary)' }}>
                  Hujan: {environment.avgDailyRain30dMm ?? '-'} mm/hr
                </p>
              </>
            ) : (
              <p className="mt-1 text-xs" style={{ color: 'var(--ink-secondary)' }}>
                Tidak tersedia
              </p>
            )}
          </div>
        </div>
      </section>

      <section
        aria-label="Akses Jalan dan Waktu Tempuh Isochrone"
        className={cardClass}
        style={cardStyle}
      >
        <h3 className="text-xs font-bold" style={{ color: 'var(--ink-primary)' }}>
          Akses Jalan & Jangkauan (Isochrone)
        </h3>

        <div className="hud-tile mt-2 p-2 text-xs">
          <span className="font-semibold" style={{ color: 'var(--ink-primary)' }}>
            Jalan Terdekat:{' '}
          </span>
          {osm.nearestRoad ? (
            <span style={{ color: 'var(--ink-secondary)' }}>
              {osm.nearestRoad.classLabel}
              {osm.nearestRoad.name ? ` (${osm.nearestRoad.name})` : ''}
              {osm.nearestRoad.widthMeters ? `, lebar ${osm.nearestRoad.widthMeters} m` : ''}
            </span>
          ) : (
            <span style={{ color: 'var(--ink-secondary)' }}>
              Belum tercatat pada OSM radius 180 m.
            </span>
          )}
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <div
            className="inline-flex rounded-md border p-0.5"
            style={{
              backgroundColor: 'var(--surface-recessed)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            {(
              [
                { id: 'auto', label: 'Berkendara' },
                { id: 'pedestrian', label: 'Jalan Kaki' },
              ] as const
            ).map((opt) => {
              const active = isochroneMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeIsochroneMode(opt.id)}
                  aria-pressed={active}
                  className="min-h-9 rounded-md px-2.5 text-[11px] font-semibold transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--surface-elevated)' : 'transparent',
                    color: active ? 'var(--ink-primary)' : 'var(--ink-secondary)',
                  }}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onToggleIsochrone}
            disabled={isochroneLoading}
            className="flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-md px-2.5 text-xs font-semibold transition-colors disabled:opacity-60"
            style={{
              backgroundColor: isochroneActive ? 'var(--accent-core)' : 'var(--brand-core)',
              color: isochroneActive ? 'var(--accent-ink)' : 'var(--brand-ink)',
            }}
          >
            <RouteIsochroneIcon className="h-4 w-4" />
            <span>
              {isochroneLoading
                ? 'Menghitung...'
                : isochroneActive
                  ? 'Sembunyikan'
                  : 'Tampilkan Isochrone'}
            </span>
          </button>
        </div>

        {isochroneActive && (
          <div className="mt-2.5 flex flex-wrap items-center gap-3 text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs" style={{ backgroundColor: '#17594A' }} />
              5 menit
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs" style={{ backgroundColor: '#2E7D32' }} />
              10 menit
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs" style={{ backgroundColor: '#B45309' }} />
              15 menit
            </span>
          </div>
        )}

        {isochroneError && (
          <p
            className="mt-2 rounded-lg p-2 text-xs"
            style={{
              backgroundColor: 'var(--status-high-bg)',
              color: 'var(--status-high-ink)',
            }}
          >
            {isochroneError}
          </p>
        )}
      </section>

      <section
        aria-label="Fasilitas Publik Terdekat"
        className={cardClass}
        style={cardStyle}
      >
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-xs font-bold" style={{ color: 'var(--ink-primary)' }}>
            Fasilitas &amp; Transportasi (1 km)
          </h3>
          <span className="text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
            OSM
          </span>
        </div>

        {railStations.length > 0 && (
          <button
            type="button"
            onClick={() => onFocusPoint(railStations[0].lat, railStations[0].lng)}
            className="mb-2 flex w-full items-center justify-between gap-2 rounded-md border px-2.5 py-2 text-left"
            style={{
              backgroundColor: 'var(--brand-soft)',
              borderColor: 'var(--brand-core)',
              color: 'var(--brand-soft-ink)',
            }}
          >
            <div className="flex min-w-0 items-center gap-2">
              <TrainIcon className="h-4 w-4 shrink-0" />
              <div className="min-w-0">
                <p className="truncate text-xs font-bold">{railStations[0].name}</p>
                <p className="text-[10px]">
                  Stasiun kereta terdekat ({railStations[0].label}). Jadwal real-time KAI/KCI belum terbuka via API publik.
                </p>
              </div>
            </div>
            <span className="font-mono-tabular shrink-0 text-xs font-bold">
              {formatDistance(railStations[0].distanceMeters)}
            </span>
          </button>
        )}

        <div className="mb-2 flex flex-wrap gap-1">
          {FACILITY_FILTERS.map((opt) => {
            const active = facilityFilter === opt.id;
            const count =
              opt.id === 'all'
                ? osm.facilities.length
                : osm.facilities.filter((f) => f.category === opt.id).length;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFacilityFilter(opt.id)}
                className="min-h-7 rounded-[4px] border px-2 text-[10px] font-semibold transition-colors"
                style={{
                  backgroundColor: active ? 'var(--brand-core)' : 'var(--surface-recessed)',
                  color: active ? 'var(--brand-ink)' : 'var(--ink-secondary)',
                  borderColor: active ? 'var(--brand-core)' : 'var(--border-subtle)',
                }}
              >
                {opt.label} ({count})
              </button>
            );
          })}
        </div>

        {osm.status !== 'ok' ? (
          <p className="hud-tile p-2 text-xs" style={{ color: 'var(--ink-secondary)' }}>
            Daftar fasilitas umum sementara tidak tersedia (server OSM sedang sibuk).
          </p>
        ) : filteredFacilities.length === 0 ? (
          <p className="hud-tile p-2 text-xs" style={{ color: 'var(--ink-secondary)' }}>
            Belum ada fasilitas untuk filter ini di OpenStreetMap dalam radius 1 km.
          </p>
        ) : (
          <ul className="space-y-1.5">
            {filteredFacilities.map((fac) => (
              <li key={fac.id}>
                <button
                  type="button"
                  onClick={() => onFocusPoint(fac.lat, fac.lng)}
                  className="hud-tile flex min-h-10 w-full items-center justify-between gap-2 px-2.5 py-1.5 text-left transition-colors"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold" style={{ color: 'var(--ink-primary)' }}>
                      {fac.name}
                    </p>
                    <p className="text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
                      {fac.label}
                    </p>
                  </div>
                  <span
                    className="font-mono-tabular shrink-0 text-xs font-semibold"
                    style={{ color: 'var(--brand-text)' }}
                  >
                    {formatDistance(fac.distanceMeters)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
