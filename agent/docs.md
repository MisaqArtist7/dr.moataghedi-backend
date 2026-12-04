# Dr. Moataghedi Backend — Architecture & Workflow Documentation

This document explains the backend architecture, tech stack, request lifecycle, security model, and operational workflows of `dr-moataghedi-backend`.

---

## 1. Tech Stack

- **Runtime:** Node.js 24 (ESM — `"type": "module"`, relative imports end in `.js`)
- **Framework:** NestJS 12 (`@nestjs/core`, `@nestjs/common`, `@nestjs/platform-express`)
- **Language:** TypeScript (strict mode)
- **Database & ORM:** PostgreSQL + Prisma 7 (`@prisma/client` 7.10.1 + `@prisma/adapter-pg` + `pg.Pool`)
- **Validation:** Zod + NestJS 12 `StandardSchemaValidationPipe` (global `APP_PIPE`)
- **Authentication:** Passwordless Mobile OTP + JWT Access Token & Rotating Refresh Token stored in **HttpOnly Cookies** (`cookie-parser`)
- **Testing & Linting:** Vitest + Supertest + Oxlint

---

## 2. Project Structure

```text
prisma/
  schema.prisma                   # 12 tables, 5 enums, full SEO & soft-delete support
prisma.config.ts                  # Prisma 7 datasource & migrations config
src/
  main.ts                         # Bootstrap: cookieParser, CORS, /api/v1 prefix, shutdown hooks
  app.module.ts                   # Root module + global Pipe, Guards, Interceptor, Exception Filter
  prisma/
    prisma.service.ts             # PrismaClient with explicit pg.Pool (max=10) & graceful shutdown
    prisma.module.ts              # Global PrismaModule
  sms/
    sms.service.ts                # SMS abstraction (test mode logs OTP; plug real provider for live)
    sms.module.ts                 # Global SmsModule
  common/
    interfaces/api-response.interface.ts
    decorators/response-message.decorator.ts   # @ResponseMessage(), @SkipResponseTransform()
    interceptors/transform-response.interceptor.ts
    filters/all-exceptions.filter.ts
    schemas/common.schemas.ts     # Shared Zod schemas (UUID, Iranian phone, pagination, slug)
  auth/                           # OTP request/verify, JWT + HttpOnly cookies, JwtAuthGuard, RolesGuard
  users/                          # Profile (/users/me) & staff/admin user management
  gallery/                        # Before/After gallery categories & items (SEO-ready)
  consultations/                  # In-person & online consultation booking + optional 4-angle photos
  faqs/                           # FAQ categories & items (FAQ Schema SEO-ready)
  surgery-steps/                  # Ordered rhinoplasty surgery steps
  articles/                       # Educational blog categories & articles (full SEO metadata)
  site-settings/                  # Key-value JsonB clinic info, about doctor, static page SEO
```

---

## 3. Request Lifecycle

Every HTTP request passes through the following pipeline in order:

```text
Incoming HTTP Request
  1. cookie-parser middleware      -> parses `access_token` & `refresh_token` cookies
  2. CORS middleware               -> allows configured origins with `credentials: true`
  3. JwtAuthGuard (APP_GUARD)      -> reads `access_token` cookie (or Bearer header fallback),
                                      verifies JWT, loads fresh active User from PostgreSQL.
                                      Routes with @Public() pass even without a token,
                                      but still attach `req.user` if a valid token is present.
  4. RolesGuard (APP_GUARD)        -> enforces @Roles(...) metadata; returns 403 if role not allowed
  5. StandardSchemaValidationPipe  -> validates @Body/@Query/@Param with Zod schemas;
                                      auto-normalizes Persian/Arabic digits (۰-۹ / ٠-٩) to English
  6. Controller -> Service         -> business logic & Prisma queries
  7. TransformResponseInterceptor  -> wraps successful return values into unified `{ success: true, ... }`
                                      (lifts `meta` & `message` for paginated responses; skips 204/streams)
  8. AllExceptionsFilter           -> catches ALL errors (HttpException, Zod 400, unknown 500)
                                      and formats into unified `{ success: false, ... }`
```

---

## 4. Authentication & Security Workflow

### 4.1 Passwordless OTP Flow
1. Frontend calls `POST /api/v1/auth/otp/request` with `{ phone }`.
2. Backend enforces a **60-second cooldown** per phone number (returns `429 Too Many Requests` if spammed).
3. Generates a cryptographically random 6-digit OTP (`crypto.randomInt`), stores its **HMAC-SHA256 hash** in `otp_codes` with a 2-minute expiration (`OTP_TTL_MINUTES`), and sends it via `SmsService`.
   - In `SMS_MODE=test` (non-production), the OTP is logged in the terminal **and** returned in `data.devOtp` for easy frontend testing.
   - In production (`SMS_MODE=live`), `devOtp` is never returned.
4. Frontend calls `POST /api/v1/auth/otp/verify` with `{ phone, code, fullName? }`.
5. Backend verifies the OTP using timing-safe comparison (`max 5 attempts`), marks it consumed, upserts the `User` (`isPhoneVerified = true`), and sets **two HttpOnly cookies**:
   - `access_token`: JWT (`15m`, `httpOnly: true`, `sameSite: 'lax'`, `path: '/'`)
   - `refresh_token`: 48-byte random opaque token (`30d`, `httpOnly: true`, `sameSite: 'lax'`, `path: '/api/v1/auth'`)
   - The refresh token is stored **hashed** (`HMAC-SHA256` with `JWT_REFRESH_SECRET`) in `refresh_tokens`.
6. Response body returns only `{ user }` — raw tokens are **never** exposed to browser JavaScript.

### 4.2 Silent Token Refresh Workflow (Frontend)
When any protected endpoint returns **`401 Unauthorized`**:
1. Frontend calls `POST /api/v1/auth/refresh` with `credentials: 'include'` (no body needed; browser automatically sends `refresh_token` cookie).
2. Backend validates the hashed token in PostgreSQL, **revokes the old token**, and issues a fresh `access_token` + `refresh_token` cookie pair (token rotation).
3. Frontend retries the original failed request once.
4. If `/auth/refresh` also returns `401`, the session has expired — redirect the user to the login modal/page.

### 4.3 Roles (RBAC)
- `SUPER_ADMIN`: Full system access (manage users/roles, delete records, manage all content and settings).
- `SECRETARY`: Clinic panel access (manage consultations, gallery, FAQs, surgery steps, articles, settings; view user list; cannot change user roles or permanently delete users/categories).
- `USER`: Regular patient/visitor (manage own profile `/users/me`, view own consultations `/consultations/my`, book consultations).

---

## 5. Database, Connection Pool & Graceful Shutdown

- **Explicit `pg.Pool`** in `PrismaService`:
  - `max`: `DB_POOL_MAX` (default `10` connections per instance — safely stays far below PostgreSQL's default 100-connection ceiling).
  - `idleTimeoutMillis`: `30000` (releases idle connections after 30s).
  - `connectionTimeoutMillis`: `5000`.
- **Graceful Shutdown** (`app.enableShutdownHooks()`):
  - On `SIGINT` or `SIGTERM` (e.g., server restart or zero-downtime deploy), NestJS stops accepting new HTTP connections, lets in-flight requests complete, and runs `PrismaService.onModuleDestroy()` / `onApplicationShutdown()` which calls `await this.$disconnect()` and `await this.pool.end()` exactly once so every PostgreSQL connection is immediately returned.

---

## 6. Local Development & Migration Commands

```bash
# Run database migrations
npx prisma migrate dev --name <migration_name>

# Open Prisma Studio (Prisma 7)
npx prisma studio

# Start backend in watch mode (default: http://localhost:4000/api/v1)
npm run start:dev

# Build, lint, and test
npm run build
npm run lint
npm test
npm run test:e2e
```
