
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

---

### 4.10 Support & Consultation Tickets (`/tickets`)

Persistent threaded chat between patients and clinic staff (`SUPER_ADMIN` / `SECRETARY`). Every message is stored permanently in PostgreSQL and visible in both the patient panel and the admin/secretary panel.

**Enum:**
```ts
export type TicketStatus = 'OPEN' | 'ANSWERED' | 'CLOSED';
```

#### Patient / User Endpoints (Authenticated)

- **`POST /tickets`** — Create a new support ticket (starts with `status: "OPEN"` and a readable `ticketCode` like `"TK-482910"`).
  - **Body:** `{ "subject": "سوال درباره جراحی بینی ترمیمی", "message": "متن سوال بیمار..." }`
  - **Success (`201`):** Returns created `SupportTicket` including its initial `messages[]`.
- **`GET /tickets/my?page=1&limit=20&status=`** — Paginated list of the logged-in user's tickets ordered by `lastMessageAt desc` (includes `_count.messages` and latest message preview).
- **`GET /tickets/my/:id`** — Full ticket + all `messages[]` ordered chronologically (`createdAt asc`). Each message has `isFromStaff: boolean` (`false` = patient, `true` = admin/secretary) and `sender: { id, fullName, role }`.
- **`POST /tickets/my/:id/messages`** — Patient sends a follow-up message in an existing ticket. Appends message (`isFromStaff: false`) and automatically sets ticket `status` back to `"OPEN"` so it bubbles to the top of the staff inbox.
  - **Body:** `{ "message": "ممنون، یه سوال دیگه هم داشتم..." }`
- **`PATCH /tickets/my/:id/close`** — Patient closes their own ticket (sets `status` to `"CLOSED"`, moving it to the Closed tab while preserving full chat history).
  - **Body:** none

#### Admin / Secretary Endpoints (Roles: `SUPER_ADMIN`, `SECRETARY`)

- **`GET /tickets?page=1&limit=20&status=&search=`** — Paginated inbox of all tickets ordered by `lastMessageAt desc` (filter by `status`, search by `subject`, `ticketCode`, patient `phone` or `fullName`).
- **`GET /tickets/:id`** — Full ticket + patient info (`user: { id, fullName, phone }`) + full `messages[]` thread.
- **`POST /tickets/:id/messages`** — Staff replies to a ticket. Appends message (`isFromStaff: true`), sets `status: "ANSWERED"`, records `assignedToId`, and triggers an SMS notification to the patient.
  - **Body:** `{ "message": "سلام، پاسخ سوال شما..." }`
- **`PATCH /tickets/:id/status`** — Update ticket status (`"OPEN"` | `"ANSWERED"` | `"CLOSED"`).
  - **Body:** `{ "status": "CLOSED" }`
