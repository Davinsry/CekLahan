'use client';

import React, { useMemo, useState } from 'react';
import type { InspectResponse } from '@/lib/types';
import { calculateBphtb, formatRupiah, formatTrillionRupiah } from '@/lib/tax';
import { ExternalIcon } from '../Icons';

interface TaxRegionTabProps {
  data: InspectResponse;
  githubRepoUrl: string;
  modularCards?: boolean;
}

const PRESET_PRICES = [
  { label: 'Rp300 jt', value: 300_000_000 },
  { label: 'Rp500 jt', value: 500_000_000 },
  { label: 'Rp1 M', value: 1_000_000_000 },
  { label: 'Rp2 M', value: 2_000_000_000 },
];

export function TaxRegionTab({
  data,
  githubRepoUrl,
  modularCards = false,
}: TaxRegionTabProps) {
  const { region, adminArea } = data;
  const [rawPrice, setRawPrice] = useState<string>('500000000');

  const numericPrice = useMemo(() => {
    const digits = rawPrice.replace(/[^0-9]/g, '');
    return digits ? Number(digits) : 0;
  }, [rawPrice]);

  const calc = useMemo(
    () =>
      calculateBphtb(
        numericPrice,
        region.config.bphtb_npoptkp,
        region.config.bphtb_rate
      ),
    [numericPrice, region.config.bphtb_npoptkp, region.config.bphtb_rate]
  );

  const detectedRegionLabel =
    adminArea.city || adminArea.province || region.config.name;

  const googleSpptQuery = `https://www.google.com/search?q=${encodeURIComponent(
    `e-SPPT PBB ${detectedRegionLabel}`
  )}`;

  const contributeRegionUrl = `${githubRepoUrl}/issues/new?template=regional-data.yml&title=${encodeURIComponent(
    `[Data Daerah] Tambah/Update ${detectedRegionLabel}`
  )}&region=${encodeURIComponent(detectedRegionLabel)}`;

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
        aria-label="Kalkulator Estimasi BPHTB"
        className={cardClass}
        style={cardStyle}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-[11px] font-medium" style={{ color: 'var(--ink-secondary)' }}>
              Estimasi BPHTB Pembeli
            </p>
            <p
              className="font-mono-tabular mt-1 text-2xl font-bold tracking-tight"
              style={{ color: 'var(--ink-primary)' }}
            >
              {formatRupiah(calc.bphtbPayable)}
            </p>
          </div>
          <span
            className="shrink-0 rounded-md px-2 py-0.5 text-[10px] font-semibold"
            style={{
              backgroundColor: region.isFallback
                ? 'var(--status-mid-bg)'
                : 'var(--status-low-bg)',
              color: region.isFallback
                ? 'var(--status-mid-ink)'
                : 'var(--status-low-ink)',
            }}
          >
            {region.isFallback ? 'Fallback Nasional' : `${region.config.name}`}
          </span>
        </div>

        {region.isFallback && (
          <p
            className="mt-2.5 rounded-lg p-2 text-[11px] leading-snug"
            style={{
              backgroundColor: 'var(--status-mid-bg)',
              color: 'var(--status-mid-ink)',
            }}
          >
            Menggunakan standar minimal nasional (NPOPTKP Rp80 juta, tarif 5%). Cek Perda setempat.
          </p>
        )}

        <div className="mt-3">
          <label
            htmlFor="bphtb-npop-input"
            className="block text-[11px] font-semibold"
            style={{ color: 'var(--ink-secondary)' }}
          >
            Harga Transaksi / NPOP (Rupiah)
          </label>
          <input
            id="bphtb-npop-input"
            type="text"
            inputMode="numeric"
            value={numericPrice > 0 ? numericPrice.toLocaleString('id-ID') : ''}
            onChange={(e) => setRawPrice(e.target.value)}
            placeholder="Contoh: 500.000.000"
            className="font-mono-tabular mt-1 h-9 w-full rounded-md border px-2.5 text-sm font-semibold"
            style={{
              backgroundColor: 'var(--surface-recessed)',
              borderColor: 'var(--border-interactive)',
              color: 'var(--ink-primary)',
            }}
          />
          <div className="mt-2 grid grid-cols-4 gap-1.5">
            {PRESET_PRICES.map((preset) => (
              <button
                key={preset.value}
                type="button"
                onClick={() => setRawPrice(String(preset.value))}
                className="font-mono-tabular min-h-8 rounded-md border px-1.5 text-[11px] font-semibold transition-colors"
                style={{
                  backgroundColor:
                    numericPrice === preset.value
                      ? 'var(--brand-soft)'
                      : 'var(--surface-recessed)',
                  color:
                    numericPrice === preset.value
                      ? 'var(--brand-soft-ink)'
                      : 'var(--ink-secondary)',
                  borderColor:
                    numericPrice === preset.value
                      ? 'var(--brand-core)'
                      : 'var(--border-subtle)',
                }}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <dl
          className="mt-2.5 grid grid-cols-3 gap-1.5 border-t pt-2 text-[11px]"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="hud-tile p-2">
            <dt style={{ color: 'var(--ink-secondary)' }}>NPOPTKP</dt>
            <dd className="font-mono-tabular mt-0.5 font-bold" style={{ color: 'var(--ink-primary)' }}>
              {formatRupiah(calc.npoptkp)}
            </dd>
          </div>
          <div className="hud-tile p-2">
            <dt style={{ color: 'var(--ink-secondary)' }}>Tarif</dt>
            <dd className="font-mono-tabular mt-0.5 font-bold" style={{ color: 'var(--ink-primary)' }}>
              {(calc.rate * 100).toFixed(1)}%
            </dd>
          </div>
          <div className="hud-tile p-2">
            <dt style={{ color: 'var(--ink-secondary)' }}>DPP</dt>
            <dd className="font-mono-tabular mt-0.5 truncate font-bold" style={{ color: 'var(--ink-primary)' }}>
              {formatRupiah(calc.taxableBase)}
            </dd>
          </div>
        </dl>

        <p className="mt-2 text-[10px]" style={{ color: 'var(--ink-secondary)' }}>
          Rumus: max(0, (NPOP - NPOPTKP) x Tarif).
          {region.config.bphtb_reference ? ` Acuan: ${region.config.bphtb_reference}` : ''}
        </p>
      </section>

      <section
        aria-label="Portal Resmi PBB dan APBD Daerah"
        className={cardClass}
        style={cardStyle}
      >
        <h3 className="text-xs font-bold" style={{ color: 'var(--ink-primary)' }}>
          Portal PBB Resmi & Postur APBD
        </h3>
        <p className="mt-1 text-[11px] leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
          CekLahan tidak meminta NIK atau NOP Anda. Verifikasi tagihan PBB / NJOP langsung melalui portal resmi Pemda.
        </p>

        <div className="mt-3 flex flex-col gap-2">
          {region.config.bapenda_pbb_url ? (
            <>
              <a
                href={region.config.bapenda_pbb_url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-9 items-center justify-center gap-2 rounded-md px-2.5 text-xs font-semibold transition-colors"
                style={{
                  backgroundColor: 'var(--brand-core)',
                  color: 'var(--brand-ink)',
                }}
              >
                <span>Cek PBB / e-SPPT Resmi ({region.config.name})</span>
                <ExternalIcon className="h-3.5 w-3.5" />
              </a>
              {region.config.bapenda_bphtb_url && (
                <a
                  href={region.config.bapenda_bphtb_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hud-tile flex min-h-10 items-center justify-center gap-2 px-3 text-xs font-semibold"
                  style={{ color: 'var(--ink-primary)' }}
                >
                  <span>Portal e-BPHTB Resmi</span>
                  <ExternalIcon className="h-3.5 w-3.5" />
                </a>
              )}
            </>
          ) : (
            <>
              <a
                href={googleSpptQuery}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-9 items-center justify-center gap-2 rounded-md px-2.5 text-xs font-semibold transition-colors"
                style={{
                  backgroundColor: 'var(--brand-core)',
                  color: 'var(--brand-ink)',
                }}
              >
                <span>Cari e-SPPT PBB {detectedRegionLabel}</span>
                <ExternalIcon className="h-3.5 w-3.5" />
              </a>
              <a
                href={contributeRegionUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hud-tile flex min-h-10 items-center justify-center gap-2 px-3 text-xs font-semibold"
                style={{ color: 'var(--ink-primary)' }}
              >
                <span>Kontribusikan Link Daerah Ini</span>
                <ExternalIcon className="h-3.5 w-3.5" />
              </a>
            </>
          )}
        </div>

        <div
          className="mt-3.5 border-t pt-3"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          {region.config.apbd_summary ? (
            <div className="space-y-2">
              <div className="grid grid-cols-3 gap-1.5">
                <div className="hud-tile p-2">
                  <p className="text-[10px]" style={{ color: 'var(--ink-secondary)' }}>
                    Pendapatan
                  </p>
                  <p
                    className="font-mono-tabular mt-0.5 text-xs font-bold"
                    style={{ color: 'var(--ink-primary)' }}
                  >
                    {formatTrillionRupiah(region.config.apbd_summary.total_revenue_idr)}
                  </p>
                </div>
                <div className="hud-tile p-2">
                  <p className="text-[10px]" style={{ color: 'var(--ink-secondary)' }}>
                    PAD
                  </p>
                  <p
                    className="font-mono-tabular mt-0.5 text-xs font-bold"
                    style={{ color: 'var(--ink-primary)' }}
                  >
                    {formatTrillionRupiah(region.config.apbd_summary.pad_idr)}
                  </p>
                </div>
                <div className="hud-tile p-2">
                  <p className="text-[10px]" style={{ color: 'var(--ink-secondary)' }}>
                    Pajak Daerah
                  </p>
                  <p
                    className="font-mono-tabular mt-0.5 text-xs font-bold"
                    style={{ color: 'var(--brand-text)' }}
                  >
                    {formatTrillionRupiah(region.config.apbd_summary.local_tax_idr)}
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-between text-[10px]" style={{ color: 'var(--ink-secondary)' }}>
                <span>
                  TA {region.config.apbd_summary.fiscal_year} ({region.config.apbd_summary.source_label})
                </span>
                <a
                  href={region.config.apbd_summary.source_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold underline"
                  style={{ color: 'var(--brand-text)' }}
                >
                  <span>SIKD</span>
                  <ExternalIcon className="h-3 w-3" />
                </a>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2 text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
              <span>Ringkasan APBD daerah ini belum tercatat di registry.</span>
              <a
                href="https://djpk.kemenkeu.go.id/portal/data/apbd"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex shrink-0 items-center gap-1 font-semibold underline"
                style={{ color: 'var(--brand-text)' }}
              >
                <span>SIKD</span>
                <ExternalIcon className="h-3 w-3" />
              </a>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
