import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';

describe('AppController (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  it('/ (GET) returns unified success response', async () => {
    const response = await request(app.getHttpServer()).get('/').expect(200);

    expect(response.body).toEqual({
      success: true,
      statusCode: 200,
      message: 'OK',
      data: 'Hello World!',
      timestamp: expect.any(String),
      path: '/',
    });
  });

  it('unknown route (GET) returns unified 404 error response', async () => {
    const response = await request(app.getHttpServer())
      .get('/does-not-exist')
      .expect(404);

    expect(response.body).toEqual({
      success: false,
      statusCode: 404,
      message: 'Cannot GET /does-not-exist',
      error: 'Not Found',
      data: null,
      timestamp: expect.any(String),
      path: '/does-not-exist',
    });
  });

  afterEach(async () => {
    await app.close();
  });
});
