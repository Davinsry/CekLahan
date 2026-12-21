'use client';

import React, { useEffect, useRef, useState } from 'react';
import { LocationContent, type LocationContentProps } from './LocationContent';

export type { PanelTabId } from './LocationContent';

type SheetSnap = 'peek' | 'mid' | 'full';

const SNAP_HEIGHTS: Record<SheetSnap, string> = {
  peek: '24dvh',
  mid: '54dvh',
  full: 'calc(100dvh - 126px)',
};

const SNAP_ORDER: SheetSnap[] = ['peek', 'mid', 'full'];

interface LocationPanelProps extends Omit<LocationContentProps, 'selectedCoords' | 'onClearSelection'> {
  selectedCoords: { lat: number; lng: number } | null;
  onClose: () => void;
}

// Bottom-sheet swipeable khusus mobile (< md) dengan 3 snap point agar scroll dan peta sama-sama lega.
export function LocationPanel({
  selectedCoords,
  onClose,
  ...rest
}: LocationPanelProps) {
  const [snap, setSnap] = useState<SheetSnap>('mid');
  const [dragOffsetPx, setDragOffsetPx] = useState<number>(0);
  const draggingRef = useRef(false);
  const startYRef = useRef(0);
  const startSnapRef = useRef<SheetSnap>('mid');

  useEffect(() => {
    if (!selectedCoords) return;
    setSnap('mid');
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && window.innerWidth < 768) onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedCoords, onClose]);

  if (!selectedCoords) return null;

  function onHandlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    draggingRef.current = true;
    startYRef.current = e.clientY;
    startSnapRef.current = snap;
    setDragOffsetPx(0);
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function onHandlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!draggingRef.current) return;
    setDragOffsetPx(e.clientY - startYRef.current);
  }

  function finishDrag() {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    const delta = dragOffsetPx;
    setDragOffsetPx(0);

    const currentIdx = SNAP_ORDER.indexOf(startSnapRef.current);
    if (delta < -55 && currentIdx < SNAP_ORDER.length - 1) {
      setSnap(SNAP_ORDER[currentIdx + 1]);
    } else if (delta > 55 && currentIdx > 0) {
      setSnap(SNAP_ORDER[currentIdx - 1]);
    }
  }

  const baseHeight = SNAP_HEIGHTS[snap];
  const computedHeight =
    dragOffsetPx !== 0
      ? `clamp(160px, calc(${baseHeight} - ${dragOffsetPx}px), calc(100dvh - 72px))`
      : baseHeight;

  return (
    <aside
      aria-label="Panel Ringkasan Inspeksi Lokasi"
      className="fixed right-0 bottom-0 left-0 z-30 flex flex-col rounded-t-xl border md:hidden"
      style={{
        height: computedHeight,
        transition: draggingRef.current ? 'none' : 'height 220ms cubic-bezier(0.22, 1, 0.36, 1)',
        backgroundColor: 'var(--surface-primary)',
        borderColor: 'var(--border-subtle)',
        boxShadow: 'var(--shadow-float)',
      }}
    >
      <div
        role="slider"
        tabIndex={0}
        aria-label="Geser tinggi panel lokasi"
        aria-valuemin={0}
        aria-valuemax={2}
        aria-valuenow={SNAP_ORDER.indexOf(snap)}
        aria-valuetext={snap === 'peek' ? 'Kecil' : snap === 'mid' ? 'Sedang' : 'Penuh'}
        onPointerDown={onHandlePointerDown}
        onPointerMove={onHandlePointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        onKeyDown={(e) => {
          const idx = SNAP_ORDER.indexOf(snap);
          if (e.key === 'ArrowUp' && idx < 2) setSnap(SNAP_ORDER[idx + 1]);
          if (e.key === 'ArrowDown' && idx > 0) setSnap(SNAP_ORDER[idx - 1]);
        }}
        className="flex touch-none flex-col items-center gap-1.5 px-3 pt-2 pb-1.5 select-none"
      >
        <span
          className="h-1.5 w-10 rounded-full"
          style={{ backgroundColor: 'var(--border-interactive)' }}
          aria-hidden="true"
        />
        <div className="flex items-center gap-1">
          {(
            [
              { id: 'peek', label: 'Kecil' },
              { id: 'mid', label: 'Sedang' },
              { id: 'full', label: 'Penuh' },
            ] as const
          ).map((opt) => {
            const active = snap === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => setSnap(opt.id)}
                className="min-h-6 rounded-full px-2.5 text-[10px] font-semibold transition-colors"
                style={{
                  backgroundColor: active ? 'var(--brand-soft)' : 'var(--surface-recessed)',
                  color: active ? 'var(--brand-soft-ink)' : 'var(--ink-secondary)',
                }}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      <LocationContent
        selectedCoords={selectedCoords}
        onClearSelection={onClose}
        {...rest}
      />
    </aside>
  );
}
