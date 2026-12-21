'use client';

import React, { useState } from 'react';
import type { CommunityNoteCategory, CommunityNoteItem, InspectResponse } from '@/lib/types';
import { formatDistance } from '@/lib/geo';
import { getSupabaseBrowserClient } from '@/lib/supabase-browser';
import { AuthOtpBox, type AuthUserSummary } from '../AuthOtpBox';
import { ExternalIcon, PinCrosshairIcon, TrashIcon } from '../Icons';

interface CommunityNotesTabProps {
  data: InspectResponse;
  githubRepoUrl: string;
  onFocusNote: (note: CommunityNoteItem) => void;
  onNoteCreated?: (note: CommunityNoteItem) => void;
  onNoteDeleted?: (noteId: string) => void;
  onNotify?: (message: string) => void;
  modularCards?: boolean;
}

const CATEGORIES: CommunityNoteCategory[] = [
  'Banjir Lokal',
  'Air Tanah',
  'ISP Fiber',
  'Keamanan/Kebisingan',
  'Akses Jalan',
];

export function CommunityNotesTab({
  data,
  githubRepoUrl,
  onFocusNote,
  onNoteCreated,
  onNoteDeleted,
  onNotify,
  modularCards = false,
}: CommunityNotesTabProps) {
  const { lat, lng } = data.coordinates;
  const { notes, radiusMeters } = data.communityNotes;

  const [authUser, setAuthUser] = useState<AuthUserSummary | null>(null);
  const [category, setCategory] = useState<CommunityNoteCategory>('Banjir Lokal');
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const issueTitle = `[Catatan Warga] ${data.adminArea.district || data.adminArea.city || 'Lokasi'} (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
  const prefilledGitHubUrl =
    `${githubRepoUrl}/issues/new?template=community-note.yml` +
    `&title=${encodeURIComponent(issueTitle)}` +
    `&coordinates=${encodeURIComponent(`${lat.toFixed(5)}, ${lng.toFixed(5)}`)}` +
    `&area=${encodeURIComponent(data.adminArea.displayName)}`;

  const cardClass = modularCards ? 'hud-card p-2.5' : 'rounded-lg border p-2.5';
  const cardStyle = modularCards
    ? undefined
    : {
        backgroundColor: 'var(--surface-elevated)',
        borderColor: 'var(--border-subtle)',
      };

  async function handleSubmitNote(e: React.FormEvent) {
    e.preventDefault();
    if (!authUser) return;
    const cleanTitle = title.trim();
    const cleanSummary = summary.trim();
    if (cleanTitle.length < 4 || cleanSummary.length < 10) {
      setFormError('Judul minimal 4 karakter dan ringkasan minimal 10 karakter.');
      return;
    }

    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    const noteId = `note-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
    const today = new Date().toISOString().slice(0, 10);
    const areaLabel = data.adminArea.district || data.adminArea.city || 'Indonesia';

    setSubmitting(true);
    setFormError(null);
    const { error } = await supabase.from('community_notes').insert({
      id: noteId,
      category,
      title: cleanTitle,
      summary: cleanSummary,
      reported_at: today,
      area_label: areaLabel,
      lat,
      lng,
      record_status: 'terverifikasi-komunitas',
      author_id: authUser.id,
      author_name: authUser.displayName,
    });
    setSubmitting(false);

    if (error) {
      setFormError(`Gagal menyimpan catatan: ${error.message}`);
      return;
    }

    const created: CommunityNoteItem = {
      id: noteId,
      category,
      title: cleanTitle,
      summary: cleanSummary,
      reported_at: today,
      area_label: areaLabel,
      lat,
      lng,
      distanceMeters: 0,
      record_status: 'terverifikasi-komunitas',
      author_id: authUser.id,
      author_name: authUser.displayName,
    };
    setTitle('');
    setSummary('');
    onNoteCreated?.(created);
    onNotify?.('Catatan warga berhasil disimpan ke peta.');
  }

  async function handleDeleteNote(noteId: string) {
    const supabase = getSupabaseBrowserClient();
    if (!supabase || !authUser) return;
    const { error } = await supabase
      .from('community_notes')
      .delete()
      .eq('id', noteId)
      .eq('author_id', authUser.id);
    if (error) {
      onNotify?.(`Gagal menghapus catatan: ${error.message}`);
      return;
    }
    onNoteDeleted?.(noteId);
    onNotify?.('Catatan warga berhasil dihapus.');
  }

  return (
    <div className={modularCards ? 'space-y-2' : 'space-y-2.5'}>
      <section className={cardClass} style={cardStyle}>
        <h3 className="text-xs font-bold" style={{ color: 'var(--ink-primary)' }}>
          Catatan Warga (Radius {formatDistance(radiusMeters)})
        </h3>
        <p className="mt-1 text-[11px] leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
          Laporan kondisi lapangan asli dari komunitas di sekitar titik ini. Masuk dengan OTP email untuk menulis catatan langsung ke Supabase.
        </p>

        <div className="mt-2">
          <AuthOtpBox idPrefix="notes-auth" onAuthChange={setAuthUser} compact />
        </div>

        {authUser && (
          <form onSubmit={(e) => void handleSubmitNote(e)} className="mt-2 space-y-1.5">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as CommunityNoteCategory)}
              className="h-9 w-full rounded-md border px-2 text-xs"
              style={{
                backgroundColor: 'var(--surface-elevated)',
                borderColor: 'var(--border-interactive)',
                color: 'var(--ink-primary)',
              }}
            >
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            <input
              type="text"
              placeholder="Judul singkat (mis. Genangan setelah hujan 1 jam)"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={100}
              className="h-9 w-full rounded-md border px-2.5 text-xs"
              style={{
                backgroundColor: 'var(--surface-elevated)',
                borderColor: 'var(--border-interactive)',
                color: 'var(--ink-primary)',
              }}
            />
            <textarea
              placeholder="Ceritakan fakta lapangan (hindari mencantumkan NIK, no HP, atau nama pemilik)."
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              rows={3}
              maxLength={500}
              className="w-full rounded-md border px-2.5 py-2 text-xs"
              style={{
                backgroundColor: 'var(--surface-elevated)',
                borderColor: 'var(--border-interactive)',
                color: 'var(--ink-primary)',
              }}
            />
            {formError && (
              <p className="text-[11px]" style={{ color: 'var(--status-high-ink)' }}>
                {formError}
              </p>
            )}
            <button
              type="submit"
              disabled={submitting}
              className="min-h-9 w-full rounded-md px-3 text-xs font-bold disabled:opacity-60"
              style={{
                backgroundColor: 'var(--brand-core)',
                color: 'var(--brand-ink)',
              }}
            >
              {submitting ? 'Menyimpan...' : 'Kirim Catatan Warga'}
            </button>
          </form>
        )}

        <a
          href={prefilledGitHubUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="hud-tile mt-2 flex min-h-8 items-center justify-center gap-1.5 px-3 text-[11px] font-semibold"
          style={{ color: 'var(--brand-text)' }}
        >
          <span>Atau Kirim via GitHub Issue</span>
          <ExternalIcon className="h-3 w-3" />
        </a>
      </section>

      {notes.length === 0 ? (
        <section className={`${cardClass} text-center`} style={cardStyle}>
          <p className="text-xs font-semibold" style={{ color: 'var(--ink-primary)' }}>
            Belum ada catatan warga di radius 2 km
          </p>
          <p className="mt-1 text-[11px] leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
            Tahu kondisi genangan hujan, air tanah, atau ISP fiber di sekitar titik ini? Jadilah kontributor pertama.
          </p>
        </section>
      ) : (
        <ul className="space-y-2">
          {notes.map((note) => {
            const isOwner = Boolean(authUser && note.author_id && note.author_id === authUser.id);
            return (
              <li key={note.id} className={cardClass} style={cardStyle}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className="rounded px-2 py-0.5 text-[10px] font-semibold"
                      style={{
                        backgroundColor: 'var(--brand-soft)',
                        color: 'var(--brand-soft-ink)',
                      }}
                    >
                      {note.category}
                    </span>
                    <span
                      className="rounded px-2 py-0.5 text-[10px] font-medium"
                      style={{
                        backgroundColor: 'var(--status-low-bg)',
                        color: 'var(--status-low-ink)',
                      }}
                    >
                      {note.author_name ? `Laporan ${note.author_name}` : 'Laporan Warga'}
                    </span>
                  </div>

                  <span
                    className="font-mono-tabular text-[11px]"
                    style={{ color: 'var(--ink-secondary)' }}
                  >
                    {note.reported_at}
                  </span>
                </div>

                <h4 className="mt-2 text-xs font-bold" style={{ color: 'var(--ink-primary)' }}>
                  {note.title}
                </h4>
                <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                  {note.summary}
                </p>

                <div
                  className="mt-2.5 flex items-center justify-between border-t pt-2 text-[11px]"
                  style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-secondary)' }}
                >
                  <span>
                    {note.area_label ? `${note.area_label} | ` : ''}
                    {note.distanceMeters !== undefined
                      ? `Jarak ${formatDistance(note.distanceMeters)}`
                      : ''}
                  </span>
                  <div className="flex items-center gap-2">
                    {isOwner && (
                      <button
                        type="button"
                        onClick={() => void handleDeleteNote(note.id)}
                        aria-label="Hapus catatan saya"
                        className="inline-flex min-h-7 items-center gap-1 rounded-[4px] px-2 font-semibold"
                        style={{
                          backgroundColor: 'var(--status-high-bg)',
                          color: 'var(--status-high-ink)',
                        }}
                      >
                        <TrashIcon className="h-3 w-3" />
                        <span>Hapus</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onFocusNote(note)}
                      className="inline-flex min-h-7 items-center gap-1 font-semibold underline-offset-2 hover:underline"
                      style={{ color: 'var(--brand-text)' }}
                    >
                      <PinCrosshairIcon className="h-3.5 w-3.5" />
                      <span>Lihat di Peta</span>
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
