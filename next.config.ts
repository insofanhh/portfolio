import type { NextConfig } from "next";
// Short links require live API routes; run next start instead of static export.
const config: NextConfig = { distDir: process.env.NEXT_BUILD_DIR || ".next", images: { unoptimized: true } };
export default config;
