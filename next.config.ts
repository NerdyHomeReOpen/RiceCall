import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  images: {
    domains: ['localhost'],
    unoptimized: true,
  },
  basePath: '',
  assetPrefix: '',
  trailingSlash: false,
  output: 'export',
  env: {
    MAIN_SERVICE_URL: process.env.MAIN_SERVICE_URL || '',
    MAIN_SERVICE_WS_URL: process.env.MAIN_SERVICE_WS_URL || '',
    DOCS_BASE_URL: process.env.DOCS_BASE_URL || '',
    WEBSITE_PUBLIC_URL: process.env.WEBSITE_PUBLIC_URL || '',
    SHOW_PUBLIC_URL: process.env.SHOW_PUBLIC_URL || '',
    ERROR_SUBMISSION_URL: process.env.ERROR_SUBMISSION_URL || '',
    MAIN_SERVICE_DEV_URL: process.env.MAIN_SERVICE_DEV_URL || '',
    MAIN_SERVICE_WS_DEV_URL: process.env.MAIN_SERVICE_WS_DEV_URL || '',
    DOCS_BASE_DEV_URL: process.env.DOCS_BASE_DEV_URL || '',
    WEBSITE_PUBLIC_DEV_URL: process.env.WEBSITE_PUBLIC_DEV_URL || '',
    SHOW_PUBLIC_DEV_URL: process.env.SHOW_PUBLIC_DEV_URL || '',
  },
  devIndicators: false,
};

export default nextConfig;
