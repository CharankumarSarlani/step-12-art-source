import { AwsClient } from 'aws4fetch';
import { createStorage, storageRegion } from '../backend/storage.js';

// Built on first use, not at import time: `next build` loads this module, and
// the storage credentials are only present at runtime.
let storage;

export function getStorage() {
  if (!storage) {
    const client = new AwsClient({
      accessKeyId: process.env.AWS_ACCESS_KEY_ID,
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
      service: 's3',
      region: storageRegion(process.env),
      retries: 2,
    });
    storage = createStorage(client, process.env.AWS_ENDPOINT_URL_S3);
  }
  return storage;
}
