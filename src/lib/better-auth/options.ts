import type { BetterAuthOptions } from 'better-auth';

/**
 * Custom options for Better Auth
 *
 * Docs: https://www.better-auth.com/docs/reference/options
 */
export const betterAuthOptions: BetterAuthOptions = {
  appName: 'RaySiteCMS',
  basePath: '/api/auth',
  emailAndPassword: {
    enabled: true,
  },
};