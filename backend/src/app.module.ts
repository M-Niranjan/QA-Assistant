import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AppConfigModule } from './config/config.module';
import { SecurityModule } from './security/security.module';
import { FirebaseModule } from './firebase/firebase.module';
import { AuthModule } from './auth/auth.module';
import { CpuModule } from './cpu/cpu.module';
import { MemoryModule } from './memory/memory.module';
import { StorageModule } from './storage/storage.module';
import { GpuModule } from './gpu/gpu.module';
import { BatteryModule } from './battery/battery.module';
import { ThermalModule } from './thermal/thermal.module';
import { HardwareModule } from './hardware/hardware.module';
import { ToolsModule } from './tools/tools.module';
import { OllamaModule } from './ollama/ollama.module';
import { AiModule } from './ai/ai.module';
import { ChatModule } from './chat/chat.module';
import { DiagnosticsModule } from './diagnostics/diagnostics.module';
import { HealthModule } from './health/health.module';

@Module({
  imports: [
    AppConfigModule,
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => [
        {
          ttl: config.get<number>('rateLimitTtlMs') ?? 60000,
          limit: config.get<number>('rateLimitMax') ?? 120,
        },
      ],
    }),
    SecurityModule,
    FirebaseModule,
    AuthModule,
    CpuModule,
    MemoryModule,
    StorageModule,
    GpuModule,
    BatteryModule,
    ThermalModule,
    HardwareModule,
    ToolsModule,
    OllamaModule,
    AiModule,
    ChatModule,
    DiagnosticsModule,
    HealthModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
