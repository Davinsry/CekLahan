import { describe, expect, it } from 'vitest';
import { calculateBphtb, formatRupiah, formatTrillionRupiah } from '@/lib/tax';

describe('BPHTB tax calculator', () => {
  it('computes BPHTB with national fallback NPOPTKP Rp80 juta and 5% rate', () => {
    const res = calculateBphtb(500_000_000, 80_000_000, 0.05);
    expect(res.taxableBase).toBe(420_000_000);
    expect(res.bphtbPayable).toBe(21_000_000);
  });

  it('computes BPHTB with DKI Jakarta NPOPTKP Rp250 juta and 5% rate', () => {
    const res = calculateBphtb(1_000_000_000, 250_000_000, 0.05);
    expect(res.taxableBase).toBe(750_000_000);
    expect(res.bphtbPayable).toBe(37_500_000);
  });

  it('clamps BPHTB to zero when NPOP is below or equal to NPOPTKP', () => {
    expect(calculateBphtb(200_000_000, 250_000_000, 0.05).bphtbPayable).toBe(0);
    expect(calculateBphtb(80_000_000, 80_000_000, 0.05).bphtbPayable).toBe(0);
    expect(calculateBphtb(-50_000_000, 80_000_000, 0.05).bphtbPayable).toBe(0);
  });

  it('formats Rupiah and Trillion figures cleanly', () => {
    expect(formatRupiah(250_000_000)).toContain('250.000.000');
    expect(formatTrillionRupiah(81_730_000_000_000)).toContain('81,73 T');
  });
});
