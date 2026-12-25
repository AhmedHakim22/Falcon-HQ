import { expect, test } from 'vitest';
import { installWay } from '../lib/install.ts';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari/604.1';
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15';
const ANDROID = 'Mozilla/5.0 (Linux; Android 15; Pixel 9) Chrome/140 Mobile Safari/537.36';

test('each device gets the way to install that works on it', () => {
  expect(installWay(IPHONE, 5, false, false)).toBe('ios');
  expect(installWay(MAC, 5, false, false)).toBe('ios'); // iPad
  expect(installWay(MAC, 0, false, false)).toBe(null); // a real Mac
  expect(installWay(ANDROID, 5, false, false)).toBe('android');
  expect(installWay(ANDROID, 5, true, false)).toBe('prompt');
});

test('nothing is offered once installed', () => {
  expect(installWay(ANDROID, 5, true, true)).toBe(null);
  expect(installWay(IPHONE, 5, false, true)).toBe(null);
});
