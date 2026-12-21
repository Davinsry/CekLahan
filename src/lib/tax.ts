export interface BphtbCalculation {
  npop: number;
  npoptkp: number;
  rate: number;
  taxableBase: number;
  bphtbPayable: number;
}

export function calculateBphtb(
  npop: number,
  npoptkp: number,
  rate: number
): BphtbCalculation {
  const safeNpop = Number.isFinite(npop) && npop > 0 ? Math.floor(npop) : 0;
  const safeNpoptkp = Number.isFinite(npoptkp) && npoptkp >= 0 ? Math.floor(npoptkp) : 0;
  const safeRate = Number.isFinite(rate) && rate >= 0 ? rate : 0.05;

  const taxableBase = Math.max(0, safeNpop - safeNpoptkp);
  const bphtbPayable = Math.round(taxableBase * safeRate);

  return {
    npop: safeNpop,
    npoptkp: safeNpoptkp,
    rate: safeRate,
    taxableBase,
    bphtbPayable,
  };
}

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatTrillionRupiah(amount: number): string {
  if (amount >= 1_000_000_000_000) {
    return `Rp${(amount / 1_000_000_000_000).toLocaleString('id-ID', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })} T`;
  }
  if (amount >= 1_000_000_000) {
    return `Rp${(amount / 1_000_000_000).toLocaleString('id-ID', {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    })} M`;
  }
  return formatRupiah(amount);
}
