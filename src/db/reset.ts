// Drops and recreates the public schema. Development only.
import { sql } from './client';

if (process.env.NODE_ENV === 'production') throw new Error('Refusing to reset a production database');
await sql.unsafe('DROP SCHEMA IF EXISTS public CASCADE; DROP SCHEMA IF EXISTS drizzle CASCADE; CREATE SCHEMA public;');
console.log('Database reset');
await sql.end();
