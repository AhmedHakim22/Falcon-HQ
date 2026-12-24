import { expect, it } from 'vitest';
import { readShared } from '../lib/share';

it('finds the link wherever the sharing app put it', () => {
  expect(readShared('')).toBeNull();
  expect(readShared('?text=' + encodeURIComponent('شوف ده https://vm.tiktok.com/abc/ حلو'))).toEqual({ title: 'شوف ده حلو', sourceUrl: 'https://vm.tiktok.com/abc/' });
  expect(readShared('?url=' + encodeURIComponent('https://a.co/x?y=1'))).toEqual({ title: '', sourceUrl: 'https://a.co/x?y=1' });
  expect(readShared('?text=' + encodeURIComponent('javascript:alert(1)'))!.sourceUrl).toBe('');
});
