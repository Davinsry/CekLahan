'use client';

import React from 'react';

interface ToggleSwitchProps {
  id: string;
  checked: boolean;
  onChange: () => void;
  ariaLabel?: string;
}

export function ToggleSwitch({ id, checked, onChange, ariaLabel }: ToggleSwitchProps) {
  return (
    <span className="relative inline-flex shrink-0 items-center">
      <input
        id={id}
        type="checkbox"
        role="switch"
        aria-checked={checked}
        aria-label={ariaLabel}
        checked={checked}
        onChange={onChange}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        className="relative inline-flex h-6 w-11 cursor-pointer items-center rounded-full p-0.5 transition-colors duration-150 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--focus-ring)]"
        style={{
          backgroundColor: checked ? 'var(--brand-core)' : 'var(--switch-track-off)',
          boxShadow: checked
            ? '0 0 10px rgba(29, 111, 92, 0.35)'
            : 'inset 0 1px 2px rgba(0, 0, 0, 0.22)',
        }}
      >
        <span
          className="h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-150"
          style={{
            transform: checked ? 'translateX(20px)' : 'translateX(0px)',
          }}
        />
      </span>
    </span>
  );
}
