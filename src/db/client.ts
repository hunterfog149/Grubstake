import 'dotenv/config';
import postgres from 'postgres';
import { drizzle } from 'drizzle-orm/postgres-js';
import * as schema from './schema';

const url = process.env.DATABASE_URL ?? 'postgres://grub:grub@localhost:5432/grubstake';

// One connection pool per server process (reused across Next.js hot reloads).
const globalForDb = globalThis as unknown as { pg?: ReturnType<typeof postgres> };
export const sql = globalForDb.pg ?? postgres(url, { max: 5 });
if (process.env.NODE_ENV !== 'production') globalForDb.pg = sql;

export const db = drizzle(sql, { schema });
export { schema };
