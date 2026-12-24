/** One place for numbers and dates, so digits look the same on every screen. */
const LOCALE = 'ar-EG-u-nu-latn';

export const num = (n: number) => Math.round(n).toLocaleString('en-US');
export const egp = (n: number) => `${num(n)} ج.م`;

/** Arabic counting: فكرة واحدة، فكرتين، 3 أفكار، 11 فكرة */
export function count(n: number, one: string, two: string, few: string) {
  if (n === 1) return one;
  if (n === 2) return two;
  return `${num(n)} ${n === 0 || (n % 100 >= 3 && n % 100 <= 10) ? few : one.split(' ')[0]}`;
}
export const points = (n: number) => count(n, 'نقطة واحدة', 'نقطتين', 'نقط');
export const days = (n: number) => count(n, 'يوم واحد', 'يومين', 'أيام');
export const videos = (n: number) => count(n, 'فيديو واحد', 'فيديوهين', 'فيديوهات');
export const orders = (n: number) => count(n, 'طلب واحد', 'طلبين', 'طلبات');

export const shortDate = (iso: string) => new Date(iso).toLocaleDateString(LOCALE, { day: 'numeric', month: 'short' });
export const time = (iso: string) => new Date(iso).toLocaleTimeString(LOCALE, { hour: 'numeric', minute: '2-digit' });
export const when = (iso: string) =>
  new Date(iso).toDateString() === new Date().toDateString() ? time(iso) : `${shortDate(iso)}، ${time(iso)}`;
/** For YYYY-MM-DD, which must not shift with the time zone. */
export const dayName = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString(LOCALE, { weekday: 'long', day: 'numeric', month: 'short' });

export const scriptName = (title: string) => title.replace(/^سكريبت: /, '');
