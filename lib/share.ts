export interface Shared {
  title: string;
  sourceUrl: string;
}

/** TikTok and Instagram put the link inside the text, not in `url`. */
export function readShared(search: string): Shared | null {
  const q = new URLSearchParams(search);
  const text = [q.get('title'), q.get('text'), q.get('url')].filter(Boolean).join(' ');
  if (!text.trim()) return null;
  const sourceUrl = text.match(/https?:\/\/[^\s"'<>]+/)?.[0] ?? '';
  const title = text.replace(/https?:\/\/\S+/g, '').replace(/\s+/g, ' ').trim().slice(0, 140);
  return { title, sourceUrl };
}
