import pg from 'pg';

// One pool per process, kept on globalThis so a dev-mode hot reload reuses it
// instead of leaking a new pool on every edit.
const cache = globalThis;

export const pool =
  cache.galleryPool ||
  new pg.Pool({
    connectionString: process.env.DATABASE_URL,
    max: 5,
    connectionTimeoutMillis: 5000,
    idleTimeoutMillis: 30000,
    statement_timeout: 15000,
  });

if (!cache.galleryPool) {
  // Neon closes idle connections when it scales to zero; the pool reconnects.
  pool.on('error', (error) => console.error('Idle database connection closed:', error.code));
  cache.galleryPool = pool;
}
