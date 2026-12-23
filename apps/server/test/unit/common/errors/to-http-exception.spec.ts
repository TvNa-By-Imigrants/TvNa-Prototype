import { describe, expect, it } from 'vitest';
import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  InternalServerErrorException,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { domainError } from '../../../../src/domain/shared/errors.ts';
import { toHttpException } from '../../../../src/common/errors/to-http-exception.ts';

describe('toHttpException', () => {
  it('maps 401 to UnauthorizedException', () => {
    expect(toHttpException(domainError('A', 'x', 401))).toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('maps 403 to ForbiddenException', () => {
    expect(toHttpException(domainError('A', 'x', 403))).toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('maps 404 to NotFoundException', () => {
    expect(toHttpException(domainError('A', 'x', 404))).toBeInstanceOf(
      NotFoundException,
    );
  });

  it('maps 409 to ConflictException', () => {
    expect(toHttpException(domainError('A', 'x', 409))).toBeInstanceOf(
      ConflictException,
    );
  });

  it('maps 429 to a rate-limit HttpException', () => {
    const exception = toHttpException(domainError('RATE_LIMITED', 'x', 429));
    expect(exception).toBeInstanceOf(HttpException);
    expect(exception.getStatus()).toBe(429);
  });

  it('maps 502 to BadGatewayException', () => {
    expect(toHttpException(domainError('UPSTREAM_UNAVAILABLE', 'x', 502))).toBeInstanceOf(
      BadGatewayException,
    );
  });

  it('maps 503 to ServiceUnavailableException', () => {
    expect(toHttpException(domainError('UPLOAD_NOT_CONFIGURED', 'x', 503))).toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('maps 500 to InternalServerErrorException', () => {
    expect(toHttpException(domainError('A', 'x', 500))).toBeInstanceOf(
      InternalServerErrorException,
    );
  });

  it('maps anything else to BadRequestException', () => {
    expect(toHttpException(domainError('A', 'x', 422))).toBeInstanceOf(
      BadRequestException,
    );
  });

  it('carries the code and message in the response body', () => {
    const exception = toHttpException(domainError('ROUTE_NOT_FOUND', 'nope', 404));

    expect(exception.getResponse()).toMatchObject({
      code: 'ROUTE_NOT_FOUND',
      message: 'nope',
    });
  });
});
