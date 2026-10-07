import { defineConfig } from '@neon/config/v1';

export default defineConfig({
  buckets: { artworks: { access: 'private' } },
  functions: {
    gallery: {
      name: 'STEP–12 artwork uploads',
      source: './index.js',
      externalPackages: ['sharp'],
      env: {
        UPLOAD_CODE: process.env.UPLOAD_CODE,
        ALLOWED_ORIGINS:
          process.env.ALLOWED_ORIGINS ||
          'https://charankumarsarlani.github.io,http://127.0.0.1:5173,http://localhost:5173',
      },
    },
  },
});
