import { Global, Module } from '@nestjs/common';
import { SafeExecutorService } from './safe-executor.service';
import { PromptInjectionGuardService } from './prompt-injection.guard';
import { LocalApiGuard } from './local-api.guard';

@Global()
@Module({
  providers: [SafeExecutorService, PromptInjectionGuardService, LocalApiGuard],
  exports: [SafeExecutorService, PromptInjectionGuardService, LocalApiGuard],
})
export class SecurityModule {}
