/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  experimental: {
    // Server Actions are enabled by default in Next 15; keep body size sane for image uploads.
    serverActions: {
      bodySizeLimit: "8mb",
    },
  },
};

export default nextConfig;
