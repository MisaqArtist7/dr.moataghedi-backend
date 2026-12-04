import type { ArgumentsHost } from '@nestjs/common';
import {
  BadRequestException,
  HttpStatus,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { AllExceptionsFilter } from './all-exceptions.filter.js';

function createMockHost(url = '/items/99', method = 'GET') {
  const json = vi.fn();
  const status = vi.fn().mockReturnValue({ json });
  const host = {
    getType: () => 'http',
    switchToHttp: () => ({
      getRequest: () => ({ originalUrl: url, url, method }),
      getResponse: () => ({ status }),
    }),
  } as unknown as ArgumentsHost;

  return { host, status, json };
}

describe('AllExceptionsFilter', () => {
  it('formats standard HttpException into the unified error envelope', () => {
    const filter = new AllExceptionsFilter();
    const { host, status, json } = createMockHost('/appointments/42');

    filter.catch(new NotFoundException('Appointment not found'), host);

    expect(status).toHaveBeenCalledWith(HttpStatus.NOT_FOUND);
    expect(json).toHaveBeenCalledWith({
      success: false,
      statusCode: 404,
      message: 'Appointment not found',
      error: 'Not Found',
      data: null,
      timestamp: expect.any(String),
      path: '/appointments/42',
    });
  });

  it('preserves validation error arrays in the errors field', () => {
    const filter = new AllExceptionsFilter();
    const { host, status, json } = createMockHost('/users', 'POST');

    filter.catch(
      new BadRequestException([
        'email must be an email',
        'name should not be empty',
      ]),
      host,
    );

    expect(status).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
    expect(json).toHaveBeenCalledWith({
      success: false,
      statusCode: 400,
      message: 'email must be an email',
      error: 'Bad Request',
      errors: ['email must be an email', 'name should not be empty'],
      data: null,
      timestamp: expect.any(String),
      path: '/users',
    });
  });

  it('hides internal details for unexpected errors and returns 500', () => {
    const errorSpy = vi
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    const filter = new AllExceptionsFilter();
    const { host, status, json } = createMockHost('/crash', 'GET');

    filter.catch(new Error('DB password leaked'), host);

    expect(errorSpy).toHaveBeenCalled();
    expect(status).toHaveBeenCalledWith(HttpStatus.INTERNAL_SERVER_ERROR);
    expect(json).toHaveBeenCalledWith({
      success: false,
      statusCode: 500,
      message: 'Internal server error',
      error: 'Internal Server Error',
      data: null,
      timestamp: expect.any(String),
      path: '/crash',
    });

    errorSpy.mockRestore();
  });
});
