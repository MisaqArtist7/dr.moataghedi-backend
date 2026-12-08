import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, type TestingModule } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { ReviewStatus, UserRole } from '../src/generated/prisma/client.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

describe('Reviews E2E (public submission, moderation, visibility & RBAC)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let jwtService: JwtService;

  const createdReviewIds: string[] = [];
  const createdUserIds: string[] = [];

  let staffToken: string;
  let patientToken: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.use(cookieParser());
    await app.init();

    prisma = app.get(PrismaService);
    jwtService = app.get(JwtService);

    const suffix = randomUUID().replace(/\D/g, '').slice(0, 7).padEnd(7, '1');
    const staffPhone = `0998${suffix}`;
    const patientPhone = `0997${suffix}`;

    const [staffUser, patientUser] = await Promise.all([
      prisma.user.create({
        data: {
          phone: staffPhone,
          fullName: 'منشی تست E2E',
          role: UserRole.SECRETARY,
          isPhoneVerified: true,
          isActive: true,
        },
      }),
      prisma.user.create({
        data: {
          phone: patientPhone,
          fullName: 'کاربر تست E2E',
          role: UserRole.USER,
          isPhoneVerified: true,
          isActive: true,
        },
      }),
    ]);

    createdUserIds.push(staffUser.id, patientUser.id);

    staffToken = await jwtService.signAsync({
      sub: staffUser.id,
      phone: staffUser.phone,
      role: staffUser.role,
    });
    patientToken = await jwtService.signAsync({
      sub: patientUser.id,
      phone: patientUser.phone,
      role: patientUser.role,
    });
  });

  afterAll(async () => {
    if (createdReviewIds.length > 0) {
      await prisma.patientReview.deleteMany({
        where: { id: { in: createdReviewIds } },
      });
    }
    if (createdUserIds.length > 0) {
      await prisma.user.deleteMany({
        where: { id: { in: createdUserIds } },
      });
    }
    await app.close();
  });

  it('rejects invalid public review payloads with 400', async () => {
    const res = await request(app.getHttpServer())
      .post('/reviews')
      .send({
        patientName: 'ا',
        rating: 6,
        comment: 'کوتاه',
      })
      .expect(400);

    expect(res.body.success).toBe(false);
  });

  it('enforces auth & RBAC on /reviews/admin (401 unauth, 403 regular USER)', async () => {
    await request(app.getHttpServer()).get('/reviews/admin').expect(401);

    await request(app.getHttpServer())
      .get('/reviews/admin')
      .set('Authorization', `Bearer ${patientToken}`)
      .expect(403);
  });

  it('runs full lifecycle: public submit (PENDING, hidden) -> staff approve + reply (visible) -> reject (hidden) -> delete', async () => {
    // 1. Public visitor submits a review (name, rating, duration, comment)
    const submitRes = await request(app.getHttpServer())
      .post('/reviews')
      .send({
        patientName: 'نازنین تست E2E',
        rating: 4,
        postOpDuration: '۶ ماه پس از عمل',
        comment:
          'تجربه بسیار خوبی از مشاوره و عمل داشتم، تنفسم کاملاً راحت است.',
      })
      .expect(201);

    expect(submitRes.body.success).toBe(true);
    const reviewId = submitRes.body.data.id as string;
    expect(reviewId).toBeTruthy();
    expect(submitRes.body.data.rating).toBe(4);
    expect(submitRes.body.data.postOpDuration).toBe('۶ ماه پس از عمل');
    expect(submitRes.body.data).not.toHaveProperty('phone');
    createdReviewIds.push(reviewId);

    // 2. Must NOT appear in public GET /reviews before staff approval
    const publicBefore = await request(app.getHttpServer())
      .get('/reviews?limit=50')
      .expect(200);

    const idsBefore = (publicBefore.body.data.items as { id: string }[]).map(
      (r) => r.id,
    );
    expect(idsBefore).not.toContain(reviewId);

    // 3. Staff sees the review in /reviews/admin with status PENDING
    const adminPending = await request(app.getHttpServer())
      .get('/reviews/admin?status=PENDING&limit=50')
      .set('Authorization', `Bearer ${staffToken}`)
      .expect(200);

    const pendingItem = (
      adminPending.body.data.items as { id: string; status: string }[]
    ).find((r) => r.id === reviewId);
    expect(pendingItem).toBeDefined();
    expect(pendingItem?.status).toBe(ReviewStatus.PENDING);

    // 4. Staff approves, features, and adds official clinic reply
    const approveRes = await request(app.getHttpServer())
      .patch(`/reviews/admin/${reviewId}`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        status: ReviewStatus.APPROVED,
        isFeatured: true,
        staffReply: 'سپاس از اعتماد و نظر ارزشمند شما.',
      })
      .expect(200);

    expect(approveRes.body.data.status).toBe(ReviewStatus.APPROVED);
    expect(approveRes.body.data.isFeatured).toBe(true);
    expect(approveRes.body.data.staffReply).toBe(
      'سپاس از اعتماد و نظر ارزشمند شما.',
    );
    expect(approveRes.body.data.reviewedById).toBeTruthy();

    // 5. Now it MUST appear in public GET /reviews with reply and without phone
    const publicAfter = await request(app.getHttpServer())
      .get('/reviews?limit=50')
      .expect(200);

    const visibleItem = (
      publicAfter.body.data.items as Record<string, unknown>[]
    ).find((r) => r.id === reviewId);
    expect(visibleItem).toBeDefined();
    expect(visibleItem?.rating).toBe(4);
    expect(visibleItem?.staffReply).toBe('سپاس از اعتماد و نظر ارزشمند شما.');
    expect(visibleItem).not.toHaveProperty('phone');

    // Public summary endpoint also responds cleanly
    const summaryRes = await request(app.getHttpServer())
      .get('/reviews/summary')
      .expect(200);
    expect(summaryRes.body.data.totalApproved).toBeGreaterThanOrEqual(1);
    expect(summaryRes.body.data.averageRating).toBeGreaterThan(0);

    // 6. Staff rejects the review -> immediately hidden from public GET /reviews
    await request(app.getHttpServer())
      .patch(`/reviews/admin/${reviewId}`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ status: ReviewStatus.REJECTED })
      .expect(200);

    const publicAfterReject = await request(app.getHttpServer())
      .get('/reviews?limit=50')
      .expect(200);

    const idsAfterReject = (
      publicAfterReject.body.data.items as { id: string }[]
    ).map((r) => r.id);
    expect(idsAfterReject).not.toContain(reviewId);

    // 7. Staff deletes the review
    await request(app.getHttpServer())
      .delete(`/reviews/admin/${reviewId}`)
      .set('Authorization', `Bearer ${staffToken}`)
      .expect(200);

    const idx = createdReviewIds.indexOf(reviewId);
    if (idx !== -1) createdReviewIds.splice(idx, 1);
  });

  it('allows staff to manually create an approved review and delete it', async () => {
    const createRes = await request(app.getHttpServer())
      .post('/reviews/admin')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        patientName: 'مریم تست دستی',
        rating: 5,
        postOpDuration: '۱ سال پس از عمل',
        comment: 'نتیجه عمل بسیار طبیعی شده و از برخورد پرسنل راضی هستم.',
        status: ReviewStatus.APPROVED,
        isFeatured: true,
      })
      .expect(201);

    const manualId = createRes.body.data.id as string;
    createdReviewIds.push(manualId);

    const publicList = await request(app.getHttpServer())
      .get('/reviews?limit=50')
      .expect(200);
    expect(
      (publicList.body.data.items as { id: string }[]).some(
        (r) => r.id === manualId,
      ),
    ).toBe(true);

    await request(app.getHttpServer())
      .delete(`/reviews/admin/${manualId}`)
      .set('Authorization', `Bearer ${staffToken}`)
      .expect(200);

    const idx = createdReviewIds.indexOf(manualId);
    if (idx !== -1) createdReviewIds.splice(idx, 1);
  });
});
