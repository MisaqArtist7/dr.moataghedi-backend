import { defineConfig, env } from 'prisma/config';

const envFiles =
  process.env.NODE_ENV === 'production'
    ? ['.env.production', '.env']
    : ['.env.local', '.env'];

for (const file of envFiles) {
  try {
    process.loadEnvFile(file);
    break;
  } catch {
    // Try next env file fallback
  }
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    url: env('DATABASE_URL'),
  },
});
