import type { Row, TableName } from './mappers';

/**
 * Durable write queue. Every change lands here (localStorage) before anything
 * is sent, and leaves only after the server confirmed it.
 */
export interface OutboxOp {
  opId: string;
  table: TableName;
  id: string;
  kind: 'upsert' | 'delete';
  row?: Row;
  voicePath?: string; // recording that must be uploaded before the row
  error?: string; // set when the server rejected it; waits for the user
}

export interface KeyValue {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export type SendResult = { ok: true } | { ok: false; permanent: boolean; message: string };

const KEY = 'falcon_outbox_v1';

export class Outbox {
  constructor(private kv: KeyValue) {}

  /** Always read from storage so several open tabs share one queue. */
  list(): OutboxOp[] {
    try {
      return JSON.parse(this.kv.getItem(KEY) || '[]');
    } catch {
      return [];
    }
  }

  private write(ops: OutboxOp[]) {
    this.kv.setItem(KEY, JSON.stringify(ops)); // may throw on a full disk: caller reports it
  }

  /** One op per record; keeps its place so a parent is always sent before its child. */
  add(op: OutboxOp) {
    const ops = this.list();
    const at = ops.findIndex((o) => o.table === op.table && o.id === op.id);
    if (at === -1) ops.push(op);
    else ops[at] = { ...op, voicePath: op.kind === 'delete' ? undefined : op.voicePath ?? ops[at].voicePath };
    this.write(ops);
  }

  /** Remove only if nothing newer replaced it while it was being sent. */
  settle(opId: string) {
    this.write(this.list().filter((o) => o.opId !== opId));
  }

  fail(opId: string, error: string) {
    this.write(this.list().map((o) => (o.opId === opId ? { ...o, error } : o)));
  }

  retryFailed() {
    this.write(this.list().map(({ error, ...o }) => o));
  }

  discardFailed() {
    this.write(this.list().filter((o) => !o.error));
  }

  clear() {
    this.kv.removeItem(KEY);
  }
}

/** Server rows with everything not yet confirmed laid on top. */
export function overlay(rows: Row[], ops: OutboxOp[], table: TableName): Row[] {
  const byId = new Map(rows.map((r) => [r.id, r]));
  for (const op of ops) {
    if (op.table !== table) continue;
    if (op.kind === 'delete') byId.delete(op.id);
    else if (op.row) byId.set(op.id, { ...byId.get(op.id), ...op.row });
  }
  return [...byId.values()];
}

/** Which failures are worth retrying? Lost network, expired session, busy server. */
export function isPermanentFailure(status: number): boolean {
  return status >= 400 && status < 500 && ![401, 408, 425, 429].includes(status);
}
