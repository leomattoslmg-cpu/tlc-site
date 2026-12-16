// Política de conteúdo: o navegador só carrega scripts, estilos, imagens e conexões das origens abaixo.
// 'unsafe-inline' nos scripts é exigência do Next.js sem nonce; mesmo assim, scripts de outros sites e envio de dados
// para domínios desconhecidos ficam bloqueados. O Turnstile (captcha) e a API do TLC são as únicas exceções.
let apiOrigem = '';
try {
  apiOrigem = process.env.NEXT_PUBLIC_API_URL ? new URL(process.env.NEXT_PUBLIC_API_URL).origin : '';
} catch {
  apiOrigem = '';
}
const csp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  `connect-src 'self' https://challenges.cloudflare.com ${apiOrigem}`.trim(),
  'frame-src https://challenges.cloudflare.com',
  "worker-src 'self'",
  "manifest-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "object-src 'none'",
  "form-action 'self'",
].join('; ');

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          // Ninguém consegue embutir o site/portal em outra página (clique disfarçado).
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()' },
          { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
          { key: 'Content-Security-Policy', value: csp },
        ],
      },
    ];
  },
  images: {
    // Fotos e capas vêm do CDN do storage da plataforma; ajuste o domínio real aqui.
    remotePatterns: process.env.NEXT_PUBLIC_CDN_HOST
      ? [{ protocol: 'https', hostname: process.env.NEXT_PUBLIC_CDN_HOST }]
      : [],
  },
};
export default nextConfig;
