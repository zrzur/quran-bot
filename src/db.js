// Per-server settings and quiz points, in one SQLite file (node:sqlite, Node 22.13+).
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";

export class Store {
  constructor(file) {
    if (file !== ":memory:") mkdirSync(dirname(file), { recursive: true });
    this.db = new DatabaseSync(file);
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS settings (
        server TEXT NOT NULL, key TEXT NOT NULL, value TEXT NOT NULL,
        PRIMARY KEY (server, key)
      );
      CREATE TABLE IF NOT EXISTS points (
        server TEXT NOT NULL, user TEXT NOT NULL, points INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY (server, user)
      );
    `);
    this.q = {
      get: this.db.prepare("SELECT value FROM settings WHERE server = ? AND key = ?"),
      set: this.db.prepare(
        "INSERT INTO settings (server, key, value) VALUES (?, ?, ?) ON CONFLICT (server, key) DO UPDATE SET value = excluded.value",
      ),
      del: this.db.prepare("DELETE FROM settings WHERE server = ? AND key = ?"),
      all: this.db.prepare("SELECT server, value FROM settings WHERE key = ?"),
      add: this.db.prepare(
        "INSERT INTO points (server, user, points) VALUES (?, ?, ?) ON CONFLICT (server, user) DO UPDATE SET points = points + excluded.points",
      ),
      one: this.db.prepare("SELECT points FROM points WHERE server = ? AND user = ?"),
      top: this.db.prepare("SELECT user, points FROM points WHERE server = ? ORDER BY points DESC LIMIT ?"),
      rank: this.db.prepare("SELECT COUNT(*) + 1 AS rank FROM points WHERE server = ? AND points > ?"),
    };
  }

  get(server, key, fallback = null) {
    const row = this.q.get.get(server, key);
    if (!row) return fallback;
    try {
      return JSON.parse(row.value);
    } catch {
      return fallback;
    }
  }

  set(server, key, value) {
    this.q.set.run(server, key, JSON.stringify(value));
  }

  /** Merge fields into an object setting */
  patch(server, key, fields) {
    const next = { ...(this.get(server, key, {}) ?? {}), ...fields };
    this.set(server, key, next);
    return next;
  }

  delete(server, key) {
    this.q.del.run(server, key);
  }

  /** Every server that has this setting: [{ server, value }] */
  all(key) {
    return this.q.all.all(key).flatMap((row) => {
      try {
        return [{ server: row.server, value: JSON.parse(row.value) }];
      } catch {
        return [];
      }
    });
  }

  addPoints(server, user, n) {
    this.q.add.run(server, user, n);
  }

  points(server, user) {
    const points = this.q.one.get(server, user)?.points ?? 0;
    const rank = points > 0 ? this.q.rank.get(server, points).rank : null;
    return { points, rank };
  }

  top(server, limit = 10) {
    return this.q.top.all(server, limit);
  }

  close() {
    this.db.close();
  }
}
