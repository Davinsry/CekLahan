import { describe, expect, it } from 'vitest';
import { formatCompactCount, parseGitHubRepoSlug } from '@/lib/github';

describe('github helpers', () => {
  it('parses valid GitHub repository URLs safely', () => {
    expect(parseGitHubRepoSlug('https://github.com/Davinsry/CekLahan')).toBe('Davinsry/CekLahan');
    expect(parseGitHubRepoSlug('https://github.com/Davinsry/CekLahan.git')).toBe('Davinsry/CekLahan');
    expect(parseGitHubRepoSlug('https://www.github.com/Davinsry/CekLahan/issues')).toBe('Davinsry/CekLahan');
  });

  it('rejects non-GitHub hosts and malformed URLs', () => {
    expect(parseGitHubRepoSlug('https://evil.example/Davinsry/CekLahan')).toBeNull();
    expect(parseGitHubRepoSlug('https://github.com/only-owner')).toBeNull();
    expect(parseGitHubRepoSlug('not-a-url')).toBeNull();
  });

  it('formats star counts compactly without inflating zeros', () => {
    expect(formatCompactCount(0)).toBe('0');
    expect(formatCompactCount(14)).toBe('14');
    expect(formatCompactCount(999)).toBe('999');
    expect(formatCompactCount(1000)).toBe('1k');
    expect(formatCompactCount(1250)).toBe('1.3k');
    expect(formatCompactCount(12400)).toBe('12k');
    expect(formatCompactCount(1_500_000)).toBe('1.5m');
  });
});
