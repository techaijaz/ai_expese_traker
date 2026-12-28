import { describe, it, expect } from 'vitest';
import { keyboardInset } from './useKeyboardInset';

describe('how much of the screen the keyboard covers', () => {
  it('is what the visible area lost, below the top', () => {
    expect(keyboardInset({ height: 500, offsetTop: 0 }, 800)).toBe(300);
    expect(keyboardInset({ height: 500, offsetTop: 40 }, 800)).toBe(260);
  });
  it('is 0 with no keyboard, with a browser that shrinks the page itself, or with no visual viewport', () => {
    expect(keyboardInset({ height: 800, offsetTop: 0 }, 800)).toBe(0);
    expect(keyboardInset({ height: 500, offsetTop: 0 }, 500)).toBe(0);
    expect(keyboardInset({ height: 900, offsetTop: 0 }, 800)).toBe(0);
    expect(keyboardInset(undefined, 800)).toBe(0);
  });
});
