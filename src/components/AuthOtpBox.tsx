'use client';

import React, { useEffect, useState } from 'react';
import { getSupabaseBrowserClient, isSupabaseBrowserConfigured } from '@/lib/supabase-browser';
import { UserIcon } from './Icons';

export interface AuthUserSummary {
  id: string;
  email: string;
  displayName: string;
}

interface AuthOtpBoxProps {
  idPrefix: string;
  onAuthChange?: (user: AuthUserSummary | null) => void;
  compact?: boolean;
}

export function AuthOtpBox({ idPrefix, onAuthChange, compact = false }: AuthOtpBoxProps) {
  const [configured] = useState(() => isSupabaseBrowserConfigured());
  const [user, setUser] = useState<AuthUserSummary | null>(null);
  const [step, setStep] = useState<'email' | 'otp'>('email');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    let mounted = true;
    const syncUser = async () => {
      const { data } = await supabase.auth.getUser();
      if (!mounted) return;
      if (data.user) {
        const metaName =
          typeof data.user.user_metadata?.display_name === 'string'
            ? data.user.user_metadata.display_name
            : data.user.email?.split('@')[0] || 'Warga';
        const summary: AuthUserSummary = {
          id: data.user.id,
          email: data.user.email || '',
          displayName: metaName,
        };
        setUser(summary);
        onAuthChange?.(summary);
      } else {
        setUser(null);
        onAuthChange?.(null);
      }
    };

    void syncUser();
    const { data: sub } = supabase.auth.onAuthStateChange(() => {
      void syncUser();
    });
    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, [onAuthChange]);

  if (!configured) {
    return (
      <p className="hud-tile p-2 text-[11px] leading-snug" style={{ color: 'var(--ink-secondary)' }}>
        Login OTP belum aktif karena variabel Supabase publik belum dikonfigurasi pada deployment ini.
      </p>
    );
  }

  async function handleSendOtp(e: React.FormEvent) {
    e.preventDefault();
    const cleanName = displayName.trim();
    const cleanEmail = email.trim().toLowerCase();
    if (cleanName.length < 2) {
      setErrorMsg('Isi nama panggilan minimal 2 huruf.');
      return;
    }
    if (!cleanEmail.includes('@')) {
      setErrorMsg('Masukkan alamat email yang valid.');
      return;
    }

    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    setBusy(true);
    setErrorMsg(null);
    setInfoMsg(null);
    const { error } = await supabase.auth.signInWithOtp({
      email: cleanEmail,
      options: {
        shouldCreateUser: true,
        data: { display_name: cleanName },
      },
    });
    setBusy(false);

    if (error) {
      setErrorMsg(`Gagal mengirim OTP: ${error.message}`);
      return;
    }
    setStep('otp');
    setInfoMsg(`Kode OTP telah dikirim ke ${cleanEmail}. Cek kotak masuk atau spam.`);
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    const cleanCode = otpCode.trim();
    const cleanEmail = email.trim().toLowerCase();
    if (cleanCode.length < 6) {
      setErrorMsg('Masukkan kode OTP 6 digit dari email.');
      return;
    }

    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    setBusy(true);
    setErrorMsg(null);
    setInfoMsg(null);
    const { data, error } = await supabase.auth.verifyOtp({
      email: cleanEmail,
      token: cleanCode,
      type: 'email',
    });
    setBusy(false);

    if (error || !data.user) {
      setErrorMsg(error?.message || 'Kode OTP tidak valid atau sudah kedaluwarsa.');
      return;
    }

    const cleanName = displayName.trim() || data.user.email?.split('@')[0] || 'Warga';
    await supabase.from('profiles').upsert({
      id: data.user.id,
      display_name: cleanName,
      updated_at: new Date().toISOString(),
    });
    setOtpCode('');
    setStep('email');
  }

  async function handleLogout() {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    setBusy(true);
    await supabase.auth.signOut();
    setBusy(false);
    setUser(null);
    onAuthChange?.(null);
  }

  if (user) {
    return (
      <div className="hud-tile flex items-center justify-between gap-2 p-2">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
            style={{ backgroundColor: 'var(--brand-soft)', color: 'var(--brand-soft-ink)' }}
          >
            <UserIcon className="h-3.5 w-3.5" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-xs font-bold" style={{ color: 'var(--ink-primary)' }}>
              {user.displayName}
            </p>
            <p className="truncate text-[10px]" style={{ color: 'var(--ink-secondary)' }}>
              {user.email}
            </p>
          </div>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={() => void handleLogout()}
          className="min-h-8 shrink-0 rounded-md border px-2.5 text-[11px] font-semibold"
          style={{
            borderColor: 'var(--border-interactive)',
            color: 'var(--ink-primary)',
          }}
        >
          Keluar
        </button>
      </div>
    );
  }

  return (
    <div className={`hud-tile ${compact ? 'p-2' : 'p-2.5'} space-y-2`}>
      {step === 'email' ? (
        <form onSubmit={(e) => void handleSendOtp(e)} className="space-y-1.5">
          <p className="text-[11px] leading-snug" style={{ color: 'var(--ink-secondary)' }}>
            Masuk cepat pakai Nama &amp; Email OTP untuk menulis Catatan Warga (membaca peta tetap tanpa login).
          </p>
          <input
            id={`${idPrefix}-name`}
            type="text"
            placeholder="Nama panggilan (mis. Budi)"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            maxLength={60}
            className="h-9 w-full rounded-md border px-2.5 text-xs"
            style={{
              backgroundColor: 'var(--surface-elevated)',
              borderColor: 'var(--border-interactive)',
              color: 'var(--ink-primary)',
            }}
          />
          <input
            id={`${idPrefix}-email`}
            type="email"
            placeholder="Email aktif untuk kode OTP"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="h-9 w-full rounded-md border px-2.5 text-xs"
            style={{
              backgroundColor: 'var(--surface-elevated)',
              borderColor: 'var(--border-interactive)',
              color: 'var(--ink-primary)',
            }}
          />
          <button
            type="submit"
            disabled={busy}
            className="min-h-9 w-full rounded-md px-3 text-xs font-semibold disabled:opacity-60"
            style={{
              backgroundColor: 'var(--brand-core)',
              color: 'var(--brand-ink)',
            }}
          >
            {busy ? 'Mengirim OTP...' : 'Kirim Kode OTP ke Email'}
          </button>
        </form>
      ) : (
        <form onSubmit={(e) => void handleVerifyOtp(e)} className="space-y-1.5">
          <input
            id={`${idPrefix}-otp`}
            type="text"
            inputMode="numeric"
            placeholder="Kode OTP 6 digit"
            value={otpCode}
            onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            className="font-mono-tabular h-9 w-full rounded-md border px-2.5 text-center text-sm font-bold tracking-widest"
            style={{
              backgroundColor: 'var(--surface-elevated)',
              borderColor: 'var(--border-interactive)',
              color: 'var(--ink-primary)',
            }}
          />
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => {
                setStep('email');
                setErrorMsg(null);
              }}
              className="min-h-9 rounded-md border px-3 text-xs font-semibold"
              style={{
                borderColor: 'var(--border-interactive)',
                color: 'var(--ink-primary)',
              }}
            >
              Ganti
            </button>
            <button
              type="submit"
              disabled={busy}
              className="min-h-9 flex-1 rounded-md px-3 text-xs font-semibold disabled:opacity-60"
              style={{
                backgroundColor: 'var(--brand-core)',
                color: 'var(--brand-ink)',
              }}
            >
              {busy ? 'Memverifikasi...' : 'Verifikasi & Masuk'}
            </button>
          </div>
        </form>
      )}

      {infoMsg && (
        <p className="text-[11px]" style={{ color: 'var(--brand-text)' }}>
          {infoMsg}
        </p>
      )}
      {errorMsg && (
        <p className="text-[11px]" style={{ color: 'var(--status-high-ink)' }}>
          {errorMsg}
        </p>
      )}
    </div>
  );
}
