import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { FirebaseService } from '../firebase/firebase.service';
import { AuthenticatedRequest, FirebaseAuthGuard } from './firebase-auth.guard';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly firebaseService: FirebaseService) {}

  @Get('status')
  @ApiOperation({ summary: 'Check whether cloud Firebase token verification is enabled' })
  getAuthStatus() {
    return {
      cloudAuthConfigured: this.firebaseService.isConfigured(),
      guestModeSupported: true,
    };
  }

  @Get('me')
  @UseGuards(FirebaseAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Verify Firebase ID token and return authenticated user identity' })
  getProfile(@Req() req: AuthenticatedRequest) {
    return {
      authenticated: true,
      user: req.firebaseUser,
    };
  }
}
