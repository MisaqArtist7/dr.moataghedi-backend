import {
  CallHandler,
  ExecutionContext,
  HttpStatus,
  Injectable,
  NestInterceptor,
  StreamableFile,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request, Response } from 'express';
import { Observable, map } from 'rxjs';
import {
  RESPONSE_MESSAGE_KEY,
  SKIP_RESPONSE_TRANSFORM_KEY,
} from '../decorators/response-message.decorator.js';
import type { ApiSuccessResponse } from '../interfaces/api-response.interface.js';

interface PaginatedOrCustomPayload<T = unknown> {
  data: T;
  meta?: Record<string, unknown>;
  message?: string;
}

const SSE_METADATA = '__sse__';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isCustomPayload(value: unknown): value is PaginatedOrCustomPayload {
  if (!isRecord(value) || !('data' in value)) {
    return false;
  }
  const keys = Object.keys(value);
  return (
    ('meta' in value || 'message' in value) &&
    keys.every((key) => key === 'data' || key === 'meta' || key === 'message')
  );
}

@Injectable()
export class TransformResponseInterceptor<T>
  implements NestInterceptor<T, ApiSuccessResponse<T> | T>
{
  constructor(private readonly reflector: Reflector) {}

  intercept(
    context: ExecutionContext,
    next: CallHandler<T>,
  ): Observable<ApiSuccessResponse<T> | T> {
    if (context.getType() !== 'http') {
      return next.handle();
    }

    const targets = [context.getHandler(), context.getClass()];
    const skipTransform = this.reflector.getAllAndOverride<boolean>(
      SKIP_RESPONSE_TRANSFORM_KEY,
      targets,
    );
    const isSse = this.reflector.getAllAndOverride<boolean>(
      SSE_METADATA,
      targets,
    );

    if (skipTransform || isSse) {
      return next.handle();
    }

    const http = context.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();

    const decoratorMessage = this.reflector.getAllAndOverride<string>(
      RESPONSE_MESSAGE_KEY,
      targets,
    );

    return next.handle().pipe(
      map((payload) => {
        // Leave 204 No Content, StreamableFile, Web Response, and ReadableStream untouched
        if (
          response.statusCode === HttpStatus.NO_CONTENT ||
          payload instanceof StreamableFile ||
          payload instanceof globalThis.Response ||
          payload instanceof ReadableStream
        ) {
          return payload;
        }

        const statusCode = response.statusCode || HttpStatus.OK;
        const timestamp = new Date().toISOString();
        const path = request.originalUrl || request.url;

        if (isCustomPayload(payload)) {
          const result: ApiSuccessResponse<T> = {
            success: true,
            statusCode,
            message: payload.message ?? decoratorMessage ?? 'OK',
            data: payload.data as T,
            ...(payload.meta !== undefined ? { meta: payload.meta } : {}),
            timestamp,
            path,
          };
          return result;
        }

        const result: ApiSuccessResponse<T> = {
          success: true,
          statusCode,
          message: decoratorMessage ?? 'OK',
          data: (payload === undefined ? null : payload) as T,
          timestamp,
          path,
        };
        return result;
      }),
    );
  }
}
