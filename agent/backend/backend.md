# Dr. Moataghedi Backend — Frontend Integration & API Contract

> **For Frontend Developers & AI Agents:**
> This file is the single source of truth for integrating the Next.js frontend with the NestJS backend. Follow every URL, response envelope, cookie rule, enum, and payload schema below strictly.

---

## 1. Connection & Cookie Rules (CRITICAL)

- **Base URL (Local):** `http://localhost:4000/api/v1`
- **Frontend `.env.local`:**
  ```env
  NEXT_PUBLIC_API_URL=http://localhost:4000/api/v1
  NEXT_PUBLIC_SITE_URL=http://localhost:3000
  ```
- **Authentication uses HttpOnly Cookies (`access_token` & `refresh_token`).**
  - **NEVER** store tokens in `localStorage` or `sessionStorage`.
  - **ALWAYS** send cookies on every request:
    - `fetch`: `{ credentials: 'include' }`
    - `axios`: `{ withCredentials: true }`
  - Always send `Content-Type: application/json` for JSON bodies.
- **Persian/Arabic digits (`۰-۹`, `٠-٩`):** Backend automatically normalizes Persian/Arabic digits for `phone`, `code` (OTP), and `nationalCode`, and accepts `+989xxxxxxxxx` or `09xxxxxxxxx`.

---

## 2. Unified API Response Format

**Every** endpoint returns one of these two exact JSON envelopes (via global `TransformResponseInterceptor` & `AllExceptionsFilter`).

### 2.1 Success Response (`success: true`)
```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": { "...": "..." },
  "timestamp": "2026-12-04T13:00:00.000Z",
  "path": "/api/v1/gallery"
}
```

### 2.2 Paginated Success Response (`success: true` with `meta`)
```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": [ { "...": "..." } ],
  "meta": {
    "total": 42,
    "page": 1,
    "limit": 20,
    "totalPages": 3
  },
  "timestamp": "2026-12-04T13:00:00.000Z",
  "path": "/api/v1/gallery?page=1&limit=20"
}
```

### 2.3 Error Response (`success: false`)
```json
{
  "success": false,
  "statusCode": 400,
  "message": "Phone number must be a valid Iranian mobile number (09xxxxxxxxx)",
  "error": "Bad Request",
  "errors": [
    "Phone number must be a valid Iranian mobile number (09xxxxxxxxx)"
  ],
  "data": null,
  "timestamp": "2026-12-04T13:00:00.000Z",
  "path": "/api/v1/auth/otp/request"
}
```
> Note: `errors` is optional and present when validation returns multiple error messages/details. `data` is always `null` on errors.

### 2.4 Ready-to-Use TypeScript Types for Frontend
```ts
export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ApiSuccessResponse<T> {
  success: true;
  statusCode: number;
  message: string;
  data: T;
  meta?: PaginationMeta;
  timestamp: string;
  path: string;
}

export interface ApiErrorResponse {
  success: false;
  statusCode: number;
  message: string;
  error: string;
  errors?: unknown;
  data: null;
  timestamp: string;
  path: string;
}

export type ApiResponse<T> = ApiSuccessResponse<T> | ApiErrorResponse;
```

### 2.5 Standard Error Handling Matrix for Frontend
| HTTP Status | Meaning | Frontend Action |
| :--- | :--- | :--- |
| `400` | Validation error (Zod) or invalid input | Display `res.message` (or map `res.errors` under form fields) |
| `401` | Access token missing/expired or wrong OTP | On protected routes, call `POST /auth/refresh` once; if it succeeds, retry original request; if it fails with `401`, clear auth state & open login |
| `403` | Authenticated but role not permitted / account disabled | Show "عدم دسترسی" message or redirect out of admin panel |
| `404` | Resource not found | Show 404 / empty state |
| `409` | Duplicate unique field (`slug`, `nationalCode`, `email`, `stepNumber`) | Show `res.message` as toast/field error |
| `429` | OTP cooldown active (60s) | Show `res.message` and keep resend timer disabled |
| `500` | Unexpected server error | Show generic retry toast |

---

## 3. Shared Enums

```ts
export type UserRole = 'SUPER_ADMIN' | 'SECRETARY' | 'USER';
export type NoseType = 'BONY' | 'FLESHY' | 'COMBINATION';
export type ConsultationType = 'IN_PERSON' | 'ONLINE';
export type ConsultationStatus = 'PENDING' | 'CONFIRMED' | 'COMPLETED' | 'CANCELLED';
export type PhotoAngle = 'FRONT' | 'RIGHT_PROFILE' | 'LEFT_PROFILE' | 'BOTTOM' | 'OTHER';
```

---

## 4. Complete Endpoints Reference

All paths below are prefixed with `/api/v1`.

---

### 4.1 Auth (`/auth`)

#### `POST /auth/otp/request` — Public
Request a 6-digit OTP SMS (60s cooldown per phone).
- **Body:**
  ```json
  { "phone": "09123456789" }
  ```
- **Success (`200`):**
  ```json
  {
    "success": true,
    "statusCode": 200,
    "message": "OTP code sent successfully",
    "data": {
      "phone": "09123456789",
      "expiresInSeconds": 120,
      "devOtp": "482910"
    }
  }
  ```
  *(Note: `devOtp` is only returned when `SMS_MODE=test` in non-production environments.)*
- **Errors:** `400` invalid phone, `429` cooldown active.

#### `POST /auth/otp/verify` — Public
Verify OTP, sign in (or auto-register), and set `access_token` + `refresh_token` HttpOnly cookies.
- **Body:**
  ```json
  {
    "phone": "09123456789",
    "code": "482910",
    "fullName": "سارا رضایی"
  }
  ```
  (`fullName` is optional: string 2–150 chars.)
- **Success (`200`):**
  Sets `Set-Cookie: access_token=...; HttpOnly` and `Set-Cookie: refresh_token=...; HttpOnly; Path=/api/v1/auth`.
  ```json
  {
    "success": true,
    "statusCode": 200,
    "message": "Signed in successfully",
    "data": {
      "user": {
        "id": "uuid",
        "phone": "09123456789",
        "role": "USER",
        "fullName": "سارا رضایی",
        "nationalCode": null,
        "email": null,
        "isPhoneVerified": true,
        "isActive": true,
        "lastLoginAt": "2026-12-04T13:00:00.000Z",
        "createdAt": "2026-12-04T13:00:00.000Z",
        "updatedAt": "2026-12-04T13:00:00.000Z",
        "deletedAt": null
      }
    }
  }
  ```
- **Errors:** `400` max attempts exceeded / invalid format, `401` invalid or expired OTP, `403` disabled account.

#### `POST /auth/refresh` — Public (uses `refresh_token` HttpOnly cookie)
Rotates cookies and returns `{ user }`.
- **Body:** none
- **Success (`200`):** `{ "user": User }` + new HttpOnly cookies.
- **Errors:** `401` missing/expired/revoked refresh token.

#### `POST /auth/logout` — Public
Revokes refresh token in DB and clears both HttpOnly cookies.
- **Body:** none
- **Success (`200`):** `{ "loggedOut": true }`

#### `GET /auth/me` — Authenticated
Returns the currently authenticated `User` object directly in `data`.
- **Errors:** `401` if not logged in.

---

### 4.2 Users (`/users`)

#### `GET /users/me` — Authenticated
Returns current user profile (`User`).

#### `PATCH /users/me` — Authenticated
Update own profile (at least one field required).
- **Body:**
  ```json
  {
    "fullName": "سارا رضایی",
    "nationalCode": "0012345678",
    "email": "sara@example.com"
  }
  ```
- **Errors:** `400` validation error, `409` duplicate `nationalCode` or `email`.

#### `GET /users` — Roles: `SUPER_ADMIN`, `SECRETARY`
Paginated list of users.
- **Query:** `page` (default `1`), `limit` (default `20`, max `100`), `role?` (`UserRole`), `search?` (matches phone or fullName).
- **Success (`200`):** `data: User[]`, `meta: PaginationMeta`.

#### `GET /users/:id` — Roles: `SUPER_ADMIN`, `SECRETARY`
- **Param:** `id` (UUID).

#### `PATCH /users/:id` — Roles: `SUPER_ADMIN`
Update user role, active status, or fullName.
- **Body:** `{ fullName?: string, role?: UserRole, isActive?: boolean }`

#### `DELETE /users/:id` — Roles: `SUPER_ADMIN`
Soft-deletes and deactivates user. Returns `{ deleted: true }`.

---

### 4.3 Gallery (`/gallery`)

#### `GET /gallery/categories` — Public
Returns active categories sorted by `sortOrder` (`GalleryCategory[]`).

#### `GET /gallery/categories/admin` — Roles: `SUPER_ADMIN`, `SECRETARY`
Returns all categories including inactive ones.

#### `POST /gallery/categories` — Roles: `SUPER_ADMIN`, `SECRETARY`
- **Body:**
  ```json
  {
    "name": "بینی طبیعی",
    "slug": "natural-nose",
    "seoTitle": "نمونه کار بینی طبیعی دکتر معتقدی",
    "seoDescription": "...",
    "sortOrder": 1,
    "isActive": true
  }
  ```

#### `PATCH /gallery/categories/:id` — Roles: `SUPER_ADMIN`, `SECRETARY`
Partial update of category fields.

#### `DELETE /gallery/categories/:id` — Roles: `SUPER_ADMIN`
Deletes category (returns `409` if gallery items still reference it).

#### `GET /gallery` — Public
Paginated published before/after gallery items.
- **Query:**
  - `page` (default `1`), `limit` (default `20`)
  - `categorySlug?` (e.g. `natural-nose`)
  - `noseType?` (`BONY` | `FLESHY` | `COMBINATION`)
  - `featured?` (`"true"` | `"false"`) — use `featured=true` for homepage showcase
- **Success (`200`):** `data: GalleryItem[]` (each includes `category: { id, name, slug }`), `meta: PaginationMeta`.

#### `GET /gallery/admin/list` — Roles: `SUPER_ADMIN`, `SECRETARY`
Same query params as `GET /gallery`, includes unpublished drafts.

#### `GET /gallery/:slug` — Public
Single published gallery item by `slug` (includes `description`, `seoTitle`, `seoDescription`, `beforeImageAlt`, `afterImageAlt`, `category`).

#### `POST /gallery` — Roles: `SUPER_ADMIN`, `SECRETARY`
- **Body:**
  ```json
  {
    "slug": "natural-rhinoplasty-front-01",
    "title": "رینوپلاستی طبیعی – نمای تمام‌رخ و تقارن چهره",
    "summary": "اصلاح پهنای تیغه و ایجاد تقارن دقیق...",
    "description": "توضیحات تکمیلی برای صفحه جزئیات...",
    "categoryId": "uuid",
    "noseType": "COMBINATION",
    "postOpDuration": "۸ ماه پس از عمل",
    "beforeImageUrl": "https://...",
    "beforeImageAlt": "قبل از عمل بینی طبیعی",
    "beforeLabel": "قبل",
    "afterImageUrl": "https://...",
    "afterImageAlt": "بعد از عمل بینی طبیعی",
    "afterLabel": "بعد",
    "seoTitle": "...",
    "seoDescription": "...",
    "isFeatured": false,
    "isPublished": true,
    "sortOrder": 0
  }
  ```
  *(Optional fields: `description`, `noseType`, `postOpDuration`, `beforeImageAlt`, `afterImageUrl`, `afterImageAlt`, `seoTitle`, `seoDescription`. Defaults: `beforeLabel="قبل"`, `afterLabel="بعد"`, `isFeatured=false`, `isPublished=true`, `sortOrder=0`.)*

#### `PATCH /gallery/:id` — Roles: `SUPER_ADMIN`, `SECRETARY`
Partial update of gallery item fields.

#### `DELETE /gallery/:id` — Roles: `SUPER_ADMIN`, `SECRETARY`
Soft-deletes gallery item.

---

### 4.4 Consultations (`/consultations`)

#### `POST /consultations` — Public (auto-links `userId` if signed in)
Submit an in-person or online consultation request. Sends tracking SMS (in test mode logs it).
- **Body:**
  ```json
  {
    "fullName": "مریم احمدی",
    "phone": "09123456789",
    "age": 26,
    "city": "تهران",
    "type": "IN_PERSON",
    "noseType": "BONY",
    "hasPreviousSurgery": false,
    "hasBreathingIssue": true,
    "preferredDate": "2026-12-10T10:00:00.000Z",
    "patientNote": "تمایل به فرم طبیعی دارم",
    "attachments": [
      { "fileUrl": "https://...", "angle": "FRONT", "label": "نمای روبه‌رو" },
      { "fileUrl": "https://...", "angle": "RIGHT_PROFILE" },
      { "fileUrl": "https://...", "angle": "LEFT_PROFILE" },
      { "fileUrl": "https://...", "angle": "BOTTOM" }
    ]
  }
  ```
  - **Required:** `fullName` (2–150), `phone` (Iranian mobile).
  - **Optional:** `age` (14–90), `city`, `type` (default `IN_PERSON`), `noseType`, `hasPreviousSurgery` (default `false`), `hasBreathingIssue` (default `false`), `preferredDate` (ISO date), `patientNote` (max 2000), `attachments` (**completely optional**, max 6 items).
- **Success (`201`):** Returns created consultation including `trackingCode` (e.g. `"DR-482913"`) and `attachments` (never includes `staffNote`).

#### `GET /consultations/track/:trackingCode` — Public
Track consultation status by `trackingCode` (e.g. `DR-482913`).
- **Success (`200`):** `{ id, trackingCode, fullName, type, status, preferredDate, scheduledAt, createdAt }`.

#### `GET /consultations/my` — Authenticated
Returns the logged-in user's own consultations (without `staffNote`).

#### `GET /consultations` — Roles: `SUPER_ADMIN`, `SECRETARY`
Paginated admin list of all consultation requests (includes `attachments` & `handledBy`).
- **Query:** `page`, `limit`, `status?` (`ConsultationStatus`), `type?` (`ConsultationType`), `search?` (name, phone, or trackingCode).

#### `GET /consultations/:id` — Roles: `SUPER_ADMIN`, `SECRETARY`
Full consultation details including `attachments`, `staffNote`, `user`, `handledBy`.

#### `PATCH /consultations/:id` — Roles: `SUPER_ADMIN`, `SECRETARY`
Secretary/Admin updates consultation status, confirmed slot, or internal note.
- **Body:**
  ```json
  {
    "status": "CONFIRMED",
    "scheduledAt": "2026-12-12T15:30:00.000Z",
    "staffNote": "تایید تلفنی انجام شد"
  }
  ```

#### `DELETE /consultations/:id` — Roles: `SUPER_ADMIN`
Soft-deletes consultation request.

---

### 4.5 FAQs (`/faqs`)

- `GET /faqs/categories` — Public (active FAQ categories)
- `POST /faqs/categories` — Roles: `SUPER_ADMIN`, `SECRETARY` (`{ name, slug, sortOrder?, isActive? }`)
- `PATCH /faqs/categories/:id` — Roles: `SUPER_ADMIN`, `SECRETARY`
- `DELETE /faqs/categories/:id` — Roles: `SUPER_ADMIN`
- `GET /faqs?categorySlug=` — Public (published FAQs with `category` — ideal for JSON-LD `FAQPage` SEO schema)
- `GET /faqs/admin?categorySlug=` — Roles: `SUPER_ADMIN`, `SECRETARY`
- `POST /faqs` — Roles: `SUPER_ADMIN`, `SECRETARY` (`{ categoryId?, question, answer, sortOrder?, isPublished? }`)
- `PATCH /faqs/:id` — Roles: `SUPER_ADMIN`, `SECRETARY`
- `DELETE /faqs/:id` — Roles: `SUPER_ADMIN`, `SECRETARY`

---

### 4.6 Surgery Steps (`/surgery-steps`)

- `GET /surgery-steps` — Public (published steps ordered by `stepNumber` ascending)
- `GET /surgery-steps/admin` — Roles: `SUPER_ADMIN`, `SECRETARY`
- `POST /surgery-steps` — Roles: `SUPER_ADMIN`, `SECRETARY`
  - **Body:** `{ stepNumber (1-100, unique), title, summary, description?, icon?, imageUrl?, imageAlt?, durationLabel?, isPublished? }`
- `PATCH /surgery-steps/:id` — Roles: `SUPER_ADMIN`, `SECRETARY`
- `DELETE /surgery-steps/:id` — Roles: `SUPER_ADMIN`

---

### 4.7 Articles / SEO Blog (`/articles`)

- `GET /articles/categories` — Public
- `POST /articles/categories` — Roles: `SUPER_ADMIN`, `SECRETARY` (`{ name, slug, seoTitle?, seoDescription?, sortOrder?, isActive? }`)
- `PATCH /articles/categories/:id` — Roles: `SUPER_ADMIN`, `SECRETARY`
- `DELETE /articles/categories/:id` — Roles: `SUPER_ADMIN`
- `GET /articles?page=&limit=&categorySlug=&search=` — Public (paginated published articles, excludes heavy `content` body for fast list loading)
- `GET /articles/admin/list` — Roles: `SUPER_ADMIN`, `SECRETARY`
- `GET /articles/:slug` — Public (full article with `content`, `seoTitle`, `seoDescription`, `canonicalUrl`, `coverImageAlt`; auto-increments `viewsCount`)
- `POST /articles` — Roles: `SUPER_ADMIN`, `SECRETARY`
  - **Body:** `{ slug, title, excerpt, content, coverImageUrl?, coverImageAlt?, readingTimeMinutes?, categoryId?, seoTitle?, seoDescription?, canonicalUrl?, isPublished? }`
- `PATCH /articles/:id` — Roles: `SUPER_ADMIN`, `SECRETARY`
- `DELETE /articles/:id` — Roles: `SUPER_ADMIN`, `SECRETARY` (soft delete)

---

### 4.8 Site Settings (`/settings`)

Key-value JSON store for clinic contact info, working hours, social links, "About Dr. Moataghedi" content, and static page SEO metadata.

- `GET /settings` — Public (returns object map `{ [key]: value }`)
- `GET /settings/:key` — Public (returns `{ key, value, description, updatedAt }`)
- `PUT /settings/:key` — Roles: `SUPER_ADMIN`, `SECRETARY`
  - **Body:** `{ value: <any JSON>, description?: string }`
  - Recommended keys: `clinic_contact`, `about_doctor`, `seo_home`, `seo_gallery`, `seo_faq`, `seo_about`
- `DELETE /settings/:key` — Roles: `SUPER_ADMIN`
