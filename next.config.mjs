/** @type {import('next').NextConfig} */
// The Supabase project the UI talks to (prod on Vercel; staging when run
// locally for testing). Only a *.supabase.co origin is ever allowed.
const PROD_SUPABASE = "https://rrbmjiilxlkspsnhbpve.supabase.co";
const envUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/$/, "");
const SUPABASE = /^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(envUrl) ? envUrl : PROD_SUPABASE;

const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "no-referrer" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "Cache-Control", value: "no-store" },
  { key: "X-Robots-Tag", value: "noindex, nofollow" },
  {
    key: "Content-Security-Policy",
    value:
      "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; " +
      `img-src 'self' data: ${SUPABASE}; connect-src 'self' ${SUPABASE}; ` +
      "frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
  },
];

const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
