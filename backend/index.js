import pg from 'pg';
import { AwsClient } from 'aws4fetch';
import { createGalleryApi } from './api.js';
import { createStorage, storageRegion } from './storage.js';

// Neon injects database and storage credentials into the deployed function.
const database = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  max: 5,
  connectionTimeoutMillis: 5000,
  idleTimeoutMillis: 30000,
  statement_timeout: 15000,
});
// Idle connections may close when Neon scales to zero; the pool reconnects.
database.on('error', (error) => console.error('Idle database connection closed:', error.code));

const client = new AwsClient({
  accessKeyId: process.env.AWS_ACCESS_KEY_ID,
  secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  service: 's3',
  region: storageRegion(process.env),
  retries: 2,
});

export default createGalleryApi({
  database,
  storage: createStorage(client, process.env.AWS_ENDPOINT_URL_S3),
  UPLOAD_CODE: process.env.UPLOAD_CODE,
  ALLOWED_ORIGINS: process.env.ALLOWED_ORIGINS,
});
