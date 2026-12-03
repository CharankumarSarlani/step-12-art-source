/** @type {import('next').NextConfig} */
const nextConfig = {
  // The container image copies .next/standalone, so Next must emit it.
  output: 'standalone',
  // Sharp stays a real Node dependency rather than being bundled into the server chunk.
  serverExternalPackages: ['sharp', 'pg'],
};

export default nextConfig;
