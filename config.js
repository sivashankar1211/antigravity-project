/**
 * Production Environment Configuration
 * Fallback values for API endpoints, environments, and feature flags.
 */

window.APP_CONFIG = window.APP_CONFIG || {
  // Backend API URL (configured via environment variable or fallback)
  API_BASE_URL: (typeof process !== 'undefined' && process.env && process.env.VITE_API_BASE_URL) 
    || 'https://api.yourdomain.com',

  // App Environment
  ENV: (typeof process !== 'undefined' && process.env && process.env.NODE_ENV) || 'production',

  // CORS & Security settings
  ENABLE_CORS_CREDENTIALS: true
};
