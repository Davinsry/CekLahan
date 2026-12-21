'use client';

import React from 'react';

interface ToastProps {
  message: string | null;
}

export function Toast({ message }: ToastProps) {
  if (!message) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-md px-3 py-2 text-sm font-medium transition-opacity duration-150"
      style={{
        backgroundColor: 'var(--brand-core)',
        color: 'var(--brand-ink)',
        boxShadow: 'var(--shadow-float)',
      }}
    >
      {message}
    </div>
  );
}
