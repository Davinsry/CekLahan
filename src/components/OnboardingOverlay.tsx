'use client';

import React, { useState } from 'react';
import { CekLahanMark } from './Icons';

export type CookieConsentLevel = 'all' | 'essential';

interface OnboardingOverlayProps {
  mode: 'welcome' | 'tutorial' | 'closed';
  onStart: (consent: CookieConsentLevel) => void;
  onFinishTutorial: () => void;
}

const TUTORIAL_STEPS: Array<{
  title: string;
  body: string;
  tip: string;
}> = [
  {
    title: 'Cari Provinsi, Kota, Desa, atau Alamat',
    body: 'Gunakan kolom pencarian di atas peta untuk menemukan wilayah dari tingkat provinsi hingga kelurahan atau nama jalan di seluruh Indonesia.',
    tip: 'Peta otomatis menyesuaikan bingkai saat memilih area provinsi, kota, atau kecamatan.',
  },
  {
    title: 'Klik Titik Mana Saja di Peta',
    body: 'Klik atau ketuk lokasi tanah/rumah yang ingin dicek. Sistem mengambil risiko bencana InaRISK, elevasi, kualitas udara, stasiun transit, dan estimasi BPHTB.',
    tip: 'Tautan URL ikut berubah sesuai titik agar mudah dibagikan.',
  },
  {
    title: 'Gunakan Sidebar Lokasi, Layer & Setelan',
    body: 'Sidebar dimulai dalam keadaan tertutup agar peta luas. Klik Lokasi untuk ringkasan titik, Layer untuk overlay bencana/geologi, dan Setelan untuk legenda, chart populer, serta akun warga.',
    tip: 'Di HP, tarik handle panel bawah ke atas atau bawah untuk mengatur tinggi tampilan.',
  },
  {
    title: 'Ganti Peta Dasar & Ikon Legenda',
    body: 'Pilih mode Terang, Satelit (lengkap dengan riwayat tahun Wayback), atau Gelap dari kapsul di pojok kanan atas.',
    tip: 'Di panel Setelan, Anda bisa memilih kategori ikon legenda yang ingin ditampilkan dan mengganti gaya kartu risiko ke bentuk lingkaran.',
  },
  {
    title: 'Bagikan Lokasi & Tambah Catatan Warga',
    body: 'Klik ikon pesawat kertas di samping kolom pencarian untuk menyalin tautan koordinat. Untuk menulis Catatan Warga ke database, masuk cepat memakai Nama + Email + OTP di tab Warga atau Setelan.',
    tip: 'Membaca peta dan data tetap 100% publik tanpa login.',
  },
];

export function OnboardingOverlay({
  mode,
  onStart,
  onFinishTutorial,
}: OnboardingOverlayProps) {
  const [step, setStep] = useState(0);

  if (mode === 'closed') return null;

  if (mode === 'welcome') {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="ceklahan-welcome-title"
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
      >
        <div
          className="ceklahan-drawer-enter w-full max-w-md rounded-lg border p-5"
          style={{
            backgroundColor: 'var(--surface-primary)',
            borderColor: 'var(--border-subtle)',
            boxShadow: 'var(--shadow-float)',
          }}
        >
          <div className="flex items-center gap-2.5">
            <span style={{ color: 'var(--brand-text)' }}>
              <CekLahanMark className="h-9 w-9" />
            </span>
            <div>
              <h1
                id="ceklahan-welcome-title"
                className="text-lg font-bold tracking-tight"
                style={{ color: 'var(--ink-primary)' }}
              >
                Selamat datang di CekLahan
              </h1>
              <p className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
                WebGIS terbuka untuk cek kondisi lahan &amp; pajak daerah Indonesia
              </p>
            </div>
          </div>

          <p
            className="mt-3 text-xs leading-relaxed"
            style={{ color: 'var(--ink-secondary)' }}
          >
            Periksa risiko banjir, gempa, longsor, geologi, elevasi, kualitas udara, jarak stasiun kereta, fasilitas sekitar, serta estimasi BPHTB dalam satu klik tanpa login.
          </p>

          <div
            className="hud-tile mt-3 p-2.5 text-[11px] leading-relaxed"
            style={{ color: 'var(--ink-secondary)' }}
          >
            <strong style={{ color: 'var(--ink-primary)' }}>Preferensi Cookie &amp; Privasi: </strong>
            Kami hanya memakai cookie esensial untuk status panduan serta cookie preferensi opsional (tema, filter legenda, dan statistik wilayah pencarian tanpa iklan maupun pelacakan identitas pribadi).
          </div>

          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              onClick={() => onStart('all')}
              className="min-h-11 flex-1 rounded-md px-4 text-xs font-bold transition-opacity hover:opacity-95"
              style={{
                backgroundColor: 'var(--brand-core)',
                color: 'var(--brand-ink)',
              }}
            >
              Mulai &amp; Terima Cookie
            </button>
            <button
              type="button"
              onClick={() => onStart('essential')}
              className="hud-tile min-h-11 px-3.5 text-xs font-semibold transition-colors"
              style={{ color: 'var(--ink-primary)' }}
            >
              Hanya Esensial
            </button>
          </div>
        </div>
      </div>
    );
  }

  const current = TUTORIAL_STEPS[step] ?? TUTORIAL_STEPS[0];
  const isFirst = step === 0;
  const isLast = step === TUTORIAL_STEPS.length - 1;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ceklahan-tutorial-title"
      className="pointer-events-none fixed inset-0 z-50 flex items-end justify-center p-4 pb-6 sm:items-center"
    >
      <div
        className="pointer-events-auto ceklahan-drawer-enter w-full max-w-md rounded-lg border p-4"
        style={{
          backgroundColor: 'var(--surface-primary)',
          borderColor: 'var(--border-subtle)',
          boxShadow: 'var(--shadow-float)',
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <span
            className="font-mono-tabular rounded px-2 py-0.5 text-[10px] font-semibold"
            style={{
              backgroundColor: 'var(--brand-soft)',
              color: 'var(--brand-soft-ink)',
            }}
          >
            Panduan {step + 1} / {TUTORIAL_STEPS.length}
          </span>
          <button
            type="button"
            onClick={() => {
              setStep(0);
              onFinishTutorial();
            }}
            className="min-h-8 rounded-md px-2 text-xs font-semibold hover:underline"
            style={{ color: 'var(--ink-secondary)' }}
          >
            Lewati (Skip)
          </button>
        </div>

        <h2
          id="ceklahan-tutorial-title"
          className="mt-2.5 text-sm font-bold"
          style={{ color: 'var(--ink-primary)' }}
        >
          {current.title}
        </h2>
        <p className="mt-1.5 text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
          {current.body}
        </p>
        <p
          className="hud-tile mt-2.5 px-2.5 py-2 text-[11px] leading-snug"
          style={{ color: 'var(--ink-secondary)' }}
        >
          {current.tip}
        </p>

        <div className="mt-3 flex items-center justify-center gap-1.5" aria-hidden="true">
          {TUTORIAL_STEPS.map((item, idx) => (
            <span
              key={item.title}
              className="h-1.5 rounded-full transition-all duration-200"
              style={{
                width: idx === step ? '18px' : '6px',
                backgroundColor: idx === step ? 'var(--brand-core)' : 'var(--border-interactive)',
              }}
            />
          ))}
        </div>

        <div className="mt-3.5 flex items-center justify-between gap-2">
          <button
            type="button"
            disabled={isFirst}
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            className="hud-tile min-h-10 px-3 text-xs font-semibold disabled:opacity-40"
            style={{ color: 'var(--ink-primary)' }}
          >
            Sebelumnya
          </button>

          <button
            type="button"
            onClick={() => {
              if (isLast) {
                setStep(0);
                onFinishTutorial();
              } else {
                setStep((s) => Math.min(TUTORIAL_STEPS.length - 1, s + 1));
              }
            }}
            className="min-h-10 rounded-md px-4 text-xs font-bold transition-opacity hover:opacity-95"
            style={{
              backgroundColor: 'var(--brand-core)',
              color: 'var(--brand-ink)',
            }}
          >
            {isLast ? 'Selesai' : 'Berikutnya'}
          </button>
        </div>
      </div>
    </div>
  );
}
