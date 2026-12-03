/**
 * 数据库层（SQLite）
 *
 * 技术选型：用 Node 24 内置的 node:sqlite，零第三方依赖、无原生编译。
 * 之所以不装 better-sqlite3：原生模块要编译，跨机器/跨 Node 版本容易炸；
 * 生产若换 PostgreSQL，只需替换本文件的实现，上层 API 无感。
 *
 * ⚠️ node:sqlite 目前是实验特性，Next.js 打包时需排除（见 next.config.js
 *    的 serverExternalPackages / experimental 配置）。
 */

import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import fs from 'node:fs';

const DATA_DIR = process.env.PIXRO_DATA_DIR || path.join(process.cwd(), '.data');
const DB_PATH = path.join(DATA_DIR, 'pixro.db');

let db = null;

/** 获取数据库单例（首次调用时建库建表） */
export function getDb() {
  if (db) return db;

  fs.mkdirSync(DATA_DIR, { recursive: true });
  db = new DatabaseSync(DB_PATH);

  // WAL 提升并发读性能；外键约束保证级联删除生效
  db.exec('PRAGMA journal_mode = WAL');
  db.exec('PRAGMA foreign_keys = ON');

  db.exec(`
    -- 用户表
    CREATE TABLE IF NOT EXISTS users (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      phone         TEXT    NOT NULL UNIQUE,   -- 手机号（登录账号）
      password_hash TEXT,                      -- scrypt 派生密钥，null = 未设密码
      nickname      TEXT,                      -- 昵称，默认脱敏手机号
      avatar        TEXT,                      -- 头像 URL
      created_at    INTEGER NOT NULL,
      updated_at    INTEGER NOT NULL,
      last_login_at INTEGER
    );

    -- 短信验证码表
    CREATE TABLE IF NOT EXISTS sms_codes (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      phone      TEXT    NOT NULL,
      code       TEXT    NOT NULL,
      scene      TEXT    NOT NULL,             -- login | reset
      expires_at INTEGER NOT NULL,
      used_at    INTEGER,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_sms_phone ON sms_codes(phone, scene);

    -- 会话表（token → 用户）
    CREATE TABLE IF NOT EXISTS sessions (
      token      TEXT    PRIMARY KEY,
      user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
  `);

  return db;
}

/**
 * 查询封装
 *
 * ⚠️ node:sqlite 只支持**具名参数**（`{a: 1}`），位置占位符 `?` 会被当成
 *    具名参数名而报 "Unknown named parameter '0'"。所以这里把 `?` 序列
 *    自动改写成 `:p0 / :p1 / ...`，调用方仍可按习惯写 `?`。
 */
export function q(sql, ...params) {
  const named = params.length > 0 && isNamedParams(params[0]);
  const stmt = getDb().prepare(named ? sql : rewritePlaceholders(sql));

  const bind = (args) => {
    if (named) return args;                       // 调用方自己传了具名参数对象
    const obj = {};
    args.forEach((v, i) => { obj[`p${i}`] = v; });
    return [obj];
  };

  return {
    all: (...a) => stmt.all(...bind(a.length ? a : params)),
    get: (...a) => stmt.get(...bind(a.length ? a : params)),
    run: (...a) => stmt.run(...bind(a.length ? a : params)),
  };
}

/** 判断调用方是否直接传了具名参数对象 */
function isNamedParams(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Date) && !Buffer.isBuffer(v);
}

/** 把 SQL 里的 `?` 依次替换为 `:p0 :p1 ...`，跳过字符串字面量里的问号 */
function rewritePlaceholders(sql) {
  let out = '';
  let i = 0;
  let quote = null;
  for (let k = 0; k < sql.length; k++) {
    const ch = sql[k];
    if (quote) {
      out += ch;
      if (ch === quote) {
        // '' 是转义的单引号，不算结束
        if (sql[k + 1] === quote) { out += sql[++k]; } else { quote = null; }
      }
      continue;
    }
    if (ch === "'" || ch === '"') { quote = ch; out += ch; continue; }
    if (ch === '?') { out += `:p${i++}`; continue; }
    out += ch;
  }
  return out;
}

export function closeDb() {
  if (db) {
    db.close();
    db = null;
  }
}
