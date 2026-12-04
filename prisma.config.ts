import { defineConfig, env } from 'prisma/config';

try {
  process.loadEnvFile();
} catch {
  // .env file is optional when env vars are injected by the runtime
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
