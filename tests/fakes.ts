import type { Row, TableName } from '../lib/sync/mappers';
import type { KeyValue, OutboxOp, SendResult } from '../lib/sync/outbox';
import type { Backend, BlobStore } from '../lib/sync/store';

export class MemoryKV implements KeyValue {
  data = new Map<string, string>();
  full = false;
  getItem = (k: string) => this.data.get(k) ?? null;
  setItem = (k: string, v: string) => { if (this.full) throw new Error('QuotaExceededError'); this.data.set(k, v); };
  removeItem = (k: string) => void this.data.delete(k);
}
export class MemoryBlobs implements BlobStore {
  data = new Map<string, Blob>();
  get = async (p: string) => this.data.get(p);
  put = async (p: string, b: Blob) => void this.data.set(p, b);
  delete = async (p: string) => void this.data.delete(p);
}
/** Server with the same rules as the real one: newest edit wins, XP source is unique. */
export class FakeServer implements Backend {
  tables = new Map<TableName, Map<string, Row>>();
  voice = new Map<string, Blob>();
  online = true;
  reject?: (op: OutboxOp) => string | undefined;
  sent: OutboxOp[] = [];
  beforeReturn?: () => Promise<void>;
  t(name: TableName) { if (!this.tables.has(name)) this.tables.set(name, new Map()); return this.tables.get(name)!; }
  rows(name: TableName) { return [...this.t(name).values()]; }
  async fetchTable(name: TableName) {
    if (!this.online) throw new Error('offline');
    const snap = this.rows(name).map((r) => ({ ...r }));
    const hook = this.beforeReturn; this.beforeReturn = undefined; await hook?.();
    return snap;
  }
  async send(op: OutboxOp): Promise<SendResult> {
    if (!this.online) throw new Error('offline');
    const why = this.reject?.(op);
    if (why) return { ok: false, permanent: true, message: why };
    this.sent.push(op);
    const t = this.t(op.table);
    if (op.kind === 'delete') { t.delete(op.id); return { ok: true }; }
    if (op.table === 'xp_ledger' && this.rows('xp_ledger').some((r) => r.source_key === op.row!.source_key)) return { ok: true };
    const old = t.get(op.id);
    if (!old || !old.updated_at || op.row!.updated_at >= old.updated_at) t.set(op.id, { ...old, ...op.row! });
    return { ok: true };
  }
  async uploadVoice(p: string, b: Blob): Promise<SendResult> { if (!this.online) throw new Error('offline'); this.voice.set(p, b); return { ok: true }; }
  async removeVoice(p: string) { this.voice.delete(p); }
}
