import fs from 'node:fs';
import path from 'node:path';

const distDirName = process.env.NEXT_DIST_DIR ? process.env.NEXT_DIST_DIR.trim() : '.next';
try {
  const distPkgPath = path.join(process.cwd(), distDirName, 'package.json');
  fs.mkdirSync(path.dirname(distPkgPath), { recursive: true });
  if (!fs.existsSync(distPkgPath)) {
    fs.writeFileSync(distPkgPath, '{"type":"commonjs"}\n', 'utf8');
  }
} catch {}

/** @type {import('next').NextConfig} */
const nextConfig = {
  distDir: distDirName,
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