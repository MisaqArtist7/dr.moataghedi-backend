import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import type { ApiErrorResponse } from '../interfaces/api-response.interface.js';

interface HttpExceptionBody {
  message?: string | string[];
  error?: string;
  errors?: unknown;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    if (host.getType() !== 'http') {
      throw exception;
    }

    const http = host.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();

    const timestamp = new Date().toISOString();
    const path = request.originalUrl || request.url;

    if (exception instanceof HttpException) {
      const statusCode = exception.getStatus();
      const rawResponse = exception.getResponse();

      let message = exception.message;
      let error = HttpStatus[statusCode] ?? 'Error';
      let errors: unknown;

      if (typeof rawResponse === 'string') {
        message = rawResponse;
      } else if (isObject(rawResponse)) {
        const body = rawResponse as HttpExceptionBody;
        if (typeof body.error === 'string') {
          error = body.error;
        }
        if (Array.isArray(body.message)) {
          message = body.message[0] ?? 'Validation failed';
          errors = body.message;
        } else if (typeof body.message === 'string') {
          message = body.message;
        }
        if (body.errors !== undefined) {
          errors = body.errors;
        }
      }

      const payload: ApiErrorResponse = {
        success: false,
        statusCode,
        message,
        error,
        ...(errors !== undefined ? { errors } : {}),
        data: null,
        timestamp,
        path,
      };

      response.status(statusCode).json(payload);
      return;
    }

    // Unexpected (non-HTTP) errors: log full details, return safe 500 response
    this.logger.error(
      `Unhandled exception on ${request.method} ${path}`,
      exception instanceof Error ? exception.stack : String(exception),
    );

    const isDev = process.env.NODE_ENV === 'development';
    const devDetail =
      exception instanceof Error ? exception.message : String(exception);

    const payload: ApiErrorResponse = {
      success: false,
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      message: isDev ? devDetail : 'Internal server error',
      error: 'Internal Server Error',
      ...(isDev ? { errors: [devDetail] } : {}),
      data: null,
      timestamp,
      path,
    };

    response.status(HttpStatus.INTERNAL_SERVER_ERROR).json(payload);
  }
}
