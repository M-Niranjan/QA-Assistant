import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Request } from 'express';
import * as crypto from 'crypto';

@Injectable()
export class LocalApiGuard implements CanActivate {
  constructor(private readonly configService: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const expectedKey = this.configService.get<string>('localApiKey') ?? '';
    if (!expectedKey) {
      return true;
    }

    const request = context.switchToHttp().getRequest<Request>();
    const headerKey =
      (request.headers['x-hardwareiq-key'] as string | undefined) ??
      this.extractBearer(request.headers.authorization);

    if (!headerKey) {
      throw new UnauthorizedException('Local API pairing key is required.');
    }

    const a = Buffer.from(headerKey, 'utf8');
    const b = Buffer.from(expectedKey, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      throw new UnauthorizedException('Invalid local API pairing key.');
    }

    return true;
  }

  private extractBearer(authHeader?: string): string | undefined {
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return undefined;
    }
    return authHeader.slice(7).trim();
  }
}
