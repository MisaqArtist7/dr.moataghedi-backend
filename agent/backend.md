
---

### 4.9 Guided Smart Clinic Assistant (`/assistant`)

AI-style guided chat widget where patients pick from curated doctor-approved topics, press Send, and receive instant answers (with optional typing animation on the frontend and click analytics on the backend).

#### `GET /assistant/topics` — Public
Returns the lightweight list of active selectable topics ordered by `sortOrder`.
- **Success (`200`):**
  ```json
  {
    "success": true,
    "statusCode": 200,
    "message": "OK",
    "data": [
      {
        "id": "uuid",
        "title": "هزینه تقریبی جراحی بینی چقدر است؟",
        "category": "هزینه‌ها",
        "sortOrder": 1
      }
    ]
  }
  ```

#### `POST /assistant/ask` — Public
Called when the user selects a topic and clicks **Send**. Increments `clickCount` and returns the doctor-approved answer + optional CTA button.
- **Body:** `{ "topicId": "uuid" }`
- **Success (`200`):**
  ```json
  {
    "success": true,
    "statusCode": 200,
    "message": "OK",
    "data": {
      "id": "uuid",
      "title": "هزینه تقریبی جراحی بینی چقدر است؟",
      "category": "هزینه‌ها",
      "answer": "هزینه دقیق پس از معاینه نوع بینی (استخوانی، گوشتی یا ترمیمی) مشخص می‌شود...",
      "ctaLabel": "رزرو نوبت مشاوره",
      "ctaUrl": "/consultation"
    }
  }
  ```

#### Admin / Panel Management
- `GET /assistant/admin/topics` — Roles: `SUPER_ADMIN`, `SECRETARY` (returns all topics including `isActive` and `clickCount` analytics)
- `POST /assistant/topics` — Roles: `SUPER_ADMIN`, `SECRETARY`
  - **Body:** `{ title, category?, answer, ctaLabel?, ctaUrl?, sortOrder?, isActive? }`
- `PATCH /assistant/topics/:id` — Roles: `SUPER_ADMIN`, `SECRETARY` (partial update)
- `DELETE /assistant/topics/:id` — Roles: `SUPER_ADMIN`
