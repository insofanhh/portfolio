import type { NextConfig } from 'next';
// Short links require live API routes; run next start instead of static export.
const config: NextConfig = {
  distDir: process.env.NEXT_BUILD_DIR || '.next',
  images: { unoptimized: true },
  async headers() {
    return [
      {
        source: '/admin',
        headers: [
          { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
          { key: 'X-Frame-Options', value: 'DENY' },
          // Native form POSTs need their same-origin Origin header even without JavaScript.
          { key: 'Referrer-Policy', value: 'same-origin' },
          { key: 'Cache-Control', value: 'private, no-store' },
        ],
      },
    ];
  },
};
export default config;
