'use client';

import React from 'react';
import type { CommunityNoteItem, InspectResponse } from '@/lib/types';
import { formatDistance } from '@/lib/geo';
import { ExternalIcon, PinCrosshairIcon } from '../Icons';

interface CommunityNotesTabProps {
  data: InspectResponse;
  githubRepoUrl: string;
  onFocusNote: (note: CommunityNoteItem) => void;
  modularCards?: boolean;
}

export function CommunityNotesTab({
  data,
  githubRepoUrl,
  onFocusNote,
  modularCards = false,
}: CommunityNotesTabProps) {
  const { lat, lng } = data.coordinates;
  const { notes, radiusMeters } = data.communityNotes;

  const issueTitle = `[Catatan Warga] ${data.adminArea.district || data.adminArea.city || 'Lokasi'} (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
  const prefilledGitHubUrl =
    `${githubRepoUrl}/issues/new?template=community-note.yml` +
    `&title=${encodeURIComponent(issueTitle)}` +
    `&coordinates=${encodeURIComponent(`${lat.toFixed(5)}, ${lng.toFixed(5)}`)}` +
    `&area=${encodeURIComponent(data.adminArea.displayName)}`;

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
      <section className={cardClass} style={cardStyle}>
        <h3 className="text-xs font-bold" style={{ color: 'var(--ink-primary)' }}>
          Catatan Warga (Radius {formatDistance(radiusMeters)})
        </h3>
        <p className="mt-1 text-[11px] leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
          Catatan lapangan bersifat read-only dari file GeoJSON di Git. Penambahan dimoderasi via GitHub Issue / PR tanpa login.
        </p>

        <a
          href={prefilledGitHubUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-2 flex min-h-9 items-center justify-center gap-2 rounded-md px-3 text-xs font-semibold transition-colors"
          style={{
            backgroundColor: 'var(--brand-core)',
            color: 'var(--brand-ink)',
          }}
        >
          <span>Tambah Catatan via GitHub</span>
          <ExternalIcon className="h-3.5 w-3.5" />
        </a>
      </section>

      {notes.length === 0 ? (
        <section className={`${cardClass} text-center`} style={cardStyle}>
          <p className="text-xs font-semibold" style={{ color: 'var(--ink-primary)' }}>
            Belum ada catatan warga di radius 2 km
          </p>
          <p className="mt-1 text-[11px] leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
            Tahu kondisi genangan hujan, kualitas air tanah, atau ISP fiber di sekitar titik ini? Tambahkan catatan pertama lewat tombol GitHub di atas.
          </p>
        </section>
      ) : (
        <ul className={modularCards ? 'space-y-2' : 'space-y-2'}>
          {notes.map((note) => (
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
                      backgroundColor:
                        note.record_status === 'terverifikasi-komunitas'
                          ? 'var(--status-low-bg)'
                          : 'var(--status-na-bg)',
                      color:
                        note.record_status === 'terverifikasi-komunitas'
                          ? 'var(--status-low-ink)'
                          : 'var(--status-na-ink)',
                    }}
                  >
                    {note.record_status === 'terverifikasi-komunitas'
                      ? 'Terverifikasi'
                      : 'Contoh Skema'}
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
                <button
                  type="button"
                  onClick={() => onFocusNote(note)}
                  className="inline-flex min-h-8 items-center gap-1 font-semibold underline-offset-2 hover:underline"
                  style={{ color: 'var(--brand-text)' }}
                >
                  <PinCrosshairIcon className="h-3.5 w-3.5" />
                  <span>Lihat di Peta</span>
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
