import type { SupabaseClient } from '@supabase/supabase-js';
import { Row, TABLES, TableName } from './mappers';
import { OutboxOp, SendResult, isPermanentFailure } from './outbox';
import type { Backend } from './store';

const BUCKET = 'voice-notes';
const ORDER: Partial<Record<TableName, string>> = { business_outcomes: 'recorded_at', team_settings: 'id' };
const PAGE = 1000;

const failure = (status: number, message: string): SendResult => ({
  ok: false, permanent: isPermanentFailure(status), message: message || `HTTP ${status}`,
});

export class SupabaseBackend implements Backend {
  private urls = new Map<string, { url: string; until: number }>();
  constructor(private sb: SupabaseClient) {}

  async fetchTable(table: TableName): Promise<Row[]> {
    const all: Row[] = [];
    for (let from = 0; ; from += PAGE) {
      let q = this.sb.from(table).select('*').order(ORDER[table] ?? 'created_at', { ascending: false }).order('id')
        .range(from, from + PAGE - 1);
      if (table === 'scripts') q = q.not('title', 'like', '__falcon_system_%'); // old chat/tasks blobs
      const { data, error } = await q;
      if (error) throw new Error(error.message);
      all.push(...((data as Row[]) ?? []));
      if (!data || data.length < PAGE) return all;
    }
  }

  async send(op: OutboxOp): Promise<SendResult> {
    const t = this.sb.from(op.table);
    const { error, status } =
      op.kind === 'delete' ? await t.delete().eq('id', op.id)
      : op.table === 'xp_ledger' ? await t.upsert(op.row!, { onConflict: 'source_key', ignoreDuplicates: true })
      : await t.upsert(op.row!, { onConflict: 'id' });
    return error ? failure(status, error.message) : { ok: true };
  }

  async uploadVoice(path: string, blob: Blob): Promise<SendResult> {
    const contentType = blob.type.split(';')[0] || 'audio/webm';
    const { error } = await this.sb.storage.from(BUCKET).upload(path, blob, { contentType, upsert: true, cacheControl: '31536000' });
    if (!error) return { ok: true };
    return failure(Number((error as any).statusCode ?? (error as any).status ?? 0), `رفع الفويس: ${error.message}`);
  }

  async removeVoice(path: string) {
    await this.sb.storage.from(BUCKET).remove([path]);
  }

  /** Short-lived link; the audio downloads only when someone presses play. */
  async voiceUrl(path: string): Promise<string> {
    const hit = this.urls.get(path);
    if (hit && hit.until > Date.now()) return hit.url;
    const { data, error } = await this.sb.storage.from(BUCKET).createSignedUrl(path, 3600);
    if (error) throw new Error(error.message);
    this.urls.set(path, { url: data.signedUrl, until: Date.now() + 50 * 60_000 });
    return data.signedUrl;
  }

  /** Database rules apply to these events too: only members receive them. */
  watch(onChange: (table: TableName) => void, onLive: (live: boolean) => void): () => void {
    const ch = this.sb.channel('falcon-db');
    for (const table of TABLES)
      ch.on('postgres_changes', { event: '*', schema: 'public', table }, () => onChange(table));
    ch.subscribe((s) => onLive(s === 'SUBSCRIBED'));
    return () => void this.sb.removeChannel(ch);
  }
}
