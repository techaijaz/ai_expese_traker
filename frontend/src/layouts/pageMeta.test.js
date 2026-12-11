import { describe, it, expect } from 'vitest';
import { pageMeta, isActivePath } from './pageMeta';

const t = (key) => key;

describe('page titles and menu', () => {
  it.each([
    ['/split', 'common.bill_split'],
    ['/split/abc', 'common.bill_split'],
    ['/assets', 'common.assets'],
    ['/analysis', 'common.analysis'],
    ['/admin/users', 'common.users'],
    ['/admin/dashboard', 'common.administration'],
  ])('names %s correctly instead of "Dashboard"', (path, title) => {
    expect(pageMeta(path, t).title).toBe(title);
  });

  it('keeps a menu entry highlighted on its detail pages only', () => {
    expect(isActivePath('/split/abc', '/split')).toBe(true);
    expect(isActivePath('/splitter', '/split')).toBe(false);
  });
});
