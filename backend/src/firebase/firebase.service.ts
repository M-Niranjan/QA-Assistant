import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as admin from 'firebase-admin';

@Injectable()
export class FirebaseService implements OnModuleInit {
  private readonly logger = new Logger(FirebaseService.name);
  private app: admin.app.App | null = null;

  constructor(private readonly configService: ConfigService) {}

  onModuleInit(): void {
    const projectId = this.configService.get<string>('firebaseProjectId');
    const clientEmail = this.configService.get<string>('firebaseClientEmail');
    const privateKey = this.configService.get<string>('firebasePrivateKey');

    if (!projectId || !clientEmail || !privateKey) {
      this.logger.log(
        'Firebase Admin credentials not provided; running in offline/local-guest-capable mode.',
      );
      return;
    }

    try {
      this.app =
        admin.apps.length > 0
          ? admin.apps[0]!
          : admin.initializeApp({
              credential: admin.credential.cert({
                projectId,
                clientEmail,
                privateKey,
              }),
            });
      this.logger.log(`Firebase Admin initialized for project '${projectId}'.`);
    } catch (error) {
      this.logger.warn(
        `Firebase Admin initialization skipped due to configuration error: ${
          error instanceof Error ? error.message : 'unknown error'
        }`,
      );
      this.app = null;
    }
  }

  isConfigured(): boolean {
    return this.app !== null;
  }

  async verifyIdToken(idToken: string): Promise<admin.auth.DecodedIdToken | null> {
    if (!this.app) {
      return null;
    }
    return this.app.auth().verifyIdToken(idToken, true);
  }

  getFirestore(): admin.firestore.Firestore | null {
    if (!this.app) {
      return null;
    }
    return this.app.firestore();
  }
}
