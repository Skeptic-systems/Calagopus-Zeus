import path from 'node:path';
import type { NextConfig } from 'next';

// The islands are drawn by the engine of the Ember theme, so the build looks in the folders next to it.
const root = path.join(import.meta.dirname, '../..');

const config: NextConfig = {
  output: 'standalone',
  outputFileTracingRoot: root,
  turbopack: { root },
  poweredByHeader: false,
  agentRules: false,
  // The demo is the panel itself, built into public/demo. It has one page for all of its addresses.
  rewrites: async () => ({
    beforeFiles: [],
    afterFiles: ['/demo', '/demo/:path((?!assets|flags|translations).*)'].map((source) => ({
      source,
      destination: '/demo/index.html',
    })),
    fallback: [],
  }),
  // Its links are written without /demo, which only matters for those opened in a new tab.
  redirects: async () =>
    ['server', 'admin', 'account'].map((area) => ({
      source: `/${area}/:path*`,
      destination: `/demo/${area}/:path*`,
      permanent: false,
    })),
  headers: async () => [
    {
      source: '/demo/assets/:path*',
      headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
    },
  ],
  experimental: { optimizePackageImports: ['@phosphor-icons/react'] },
};

export default config;
