/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    optimizePackageImports: ['@excalidraw/excalidraw'],
  },
  webpack: (config, { isServer }) => {
    // Fix for Excalidraw and other canvas-related dependencies
    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        path: false,
        os: false,
      };
    }
    
    return config;
  },
  typescript: {
    // Allow build to complete even with type errors during migration
    ignoreBuildErrors: true,
  },
  eslint: {
    // Allow build to complete even with ESLint errors during migration
    ignoreDuringBuilds: true,
  },
}

export default nextConfig 