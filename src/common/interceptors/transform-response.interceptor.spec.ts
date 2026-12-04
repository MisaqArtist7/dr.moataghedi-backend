import type { CallHandler, ExecutionContext } from '@nestjs/common';
import { HttpStatus, StreamableFile } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { firstValueFrom, of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import {
  RESPONSE_MESSAGE_KEY,
  SKIP_RESPONSE_TRANSFORM_KEY,
} from '../decorators/response-message.decorator.js';
import { TransformResponseInterceptor } from './transform-response.interceptor.js';

function createMockContext(
  statusCode = HttpStatus.OK,
  url = '/test',
): ExecutionContext {
  return {
    getType: () => 'http',
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({
      getRequest: () => ({ originalUrl: url, url }),
      getResponse: () => ({ statusCode }),
    }),
  } as unknown as ExecutionContext;
}

describe('TransformResponseInterceptor', () => {
  it('wraps plain data in the unified success envelope', async () => {
    const reflector = {
      getAllAndOverride: vi.fn().mockReturnValue(undefined),
    } as unknown as Reflector;
    const interceptor = new TransformResponseInterceptor(reflector);
    const context = createMockContext(HttpStatus.OK, '/users');
    const next: CallHandler = { handle: () => of({ id: 1, name: 'Ali' }) };

    const result = await firstValueFrom(interceptor.intercept(context, next));

    expect(result).toEqual({
      success: true,
      statusCode: 200,
      message: 'OK',
      data: { id: 1, name: 'Ali' },
      timestamp: expect.any(String),
      path: '/users',
    });
  });

  it('uses custom @ResponseMessage() metadata when present', async () => {
    const reflector = {
      getAllAndOverride: vi.fn((key: string) =>
        key === RESPONSE_MESSAGE_KEY ? 'User created' : undefined,
      ),
    } as unknown as Reflector;
    const interceptor = new TransformResponseInterceptor(reflector);
    const context = createMockContext(HttpStatus.CREATED, '/users');
    const next: CallHandler = { handle: () => of({ id: 2 }) };

    const result = await firstValueFrom(interceptor.intercept(context, next));

    expect(result).toMatchObject({
      success: true,
      statusCode: 201,
      message: 'User created',
      data: { id: 2 },
      path: '/users',
    });
  });

  it('lifts meta and message from paginated payloads without double-wrapping data', async () => {
    const reflector = {
      getAllAndOverride: vi.fn().mockReturnValue(undefined),
    } as unknown as Reflector;
    const interceptor = new TransformResponseInterceptor(reflector);
    const context = createMockContext(HttpStatus.OK, '/posts?page=1');
    const next: CallHandler = {
      handle: () =>
        of({
          data: [{ id: 1 }],
          meta: { total: 10, page: 1 },
          message: 'Posts fetched',
        }),
    };

    const result = await firstValueFrom(interceptor.intercept(context, next));

    expect(result).toMatchObject({
      success: true,
      statusCode: 200,
      message: 'Posts fetched',
      data: [{ id: 1 }],
      meta: { total: 10, page: 1 },
      path: '/posts?page=1',
    });
  });

  it('skips wrapping when @SkipResponseTransform() is set', async () => {
    const reflector = {
      getAllAndOverride: vi.fn((key: string) =>
        key === SKIP_RESPONSE_TRANSFORM_KEY ? true : undefined,
      ),
    } as unknown as Reflector;
    const interceptor = new TransformResponseInterceptor(reflector);
    const context = createMockContext(HttpStatus.OK, '/webhook');
    const next: CallHandler = { handle: () => of('raw-ok') };

    const result = await firstValueFrom(interceptor.intercept(context, next));

    expect(result).toBe('raw-ok');
  });

  it('leaves StreamableFile untouched', async () => {
    const reflector = {
      getAllAndOverride: vi.fn().mockReturnValue(undefined),
    } as unknown as Reflector;
    const interceptor = new TransformResponseInterceptor(reflector);
    const context = createMockContext(HttpStatus.OK, '/download');
    const file = new StreamableFile(Buffer.from('hello'));
    const next: CallHandler = { handle: () => of(file) };

    const result = await firstValueFrom(interceptor.intercept(context, next));

    expect(result).toBe(file);
  });
});
