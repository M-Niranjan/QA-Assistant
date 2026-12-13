import {
  CanActivate,
  ExecutionContext,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { Request } from 'express';
import { FirebaseService } from '../firebase/firebase.service';

export interface AuthenticatedRequest extends Request {
  firebaseUser?: {
    uid: string;
    email?: string;
    name?: string;
  };
}

@Injectable()
export class FirebaseAuthGuard implements CanActivate {
  constructor(private readonly firebaseService: FirebaseService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (!this.firebaseService.isConfigured()) {
      throw new ServiceUnavailableException(
        'Cloud authentication is not configured on this local backend instance.',
      );
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const authHeader = request.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException('Firebase ID token is required.');
    }

    const idToken = authHeader.slice(7).trim();
    if (!idToken) {
      throw new UnauthorizedException('Firebase ID token is empty.');
    }

    try {
      const decoded = await this.firebaseService.verifyIdToken(idToken);
      if (!decoded) {
        throw new UnauthorizedException('Unable to verify Firebase ID token.');
      }
      request.firebaseUser = {
        uid: decoded.uid,
        email: decoded.email,
        name: typeof decoded.name === 'string' ? decoded.name : undefined,
      };
      return true;
    } catch {
      throw new UnauthorizedException('Invalid or expired Firebase ID token.');
    }
  }
}
