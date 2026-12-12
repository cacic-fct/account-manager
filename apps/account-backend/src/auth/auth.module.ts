import { ApplicationVisibilityController } from './application-visibility.controller';
import { ApplicationVisibilityService } from './services/application-visibility.service';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { BullModule } from '@nestjs/bullmq';
import { AuthController } from './auth.controller';
import { AccountLinkingController } from './account-linking/account-linking.controller';
import { AdminAccountMergeController } from './account-linking/admin-account-merge.controller';
import { AccountLinkingService } from './account-linking/account-linking.service';
import { AccountLinkingProcessor } from './account-linking/account-linking.processor';
import { ACCOUNT_MERGE_QUEUE } from './account-linking/account-linking.queue';
import { KeycloakService } from './services/keycloak.service';
import { UserService } from './services/user.service';
import { UserSchemaReconciliationService } from './services/user-schema-reconciliation.service';
import { EventManagerProfileSyncService } from './services/event-manager-profile-sync.service';
import { FileValidationService } from './services/file-validation.service';
import { RateLimitService } from './services/rate-limit.service';
import { AccountPermissionService } from './services/account-permission.service';
import { AccountPermissionGuard } from './guards/account-permission.guard';
import { AuthGuard } from './guards/auth.guard';
import { CurrentUserGuard } from './guards/current-user.guard';
import { DiscordAdminGuard } from './guards/discord-admin.guard';
import { KeycloakRoleGuard } from './guards/keycloak-role.guard';
import { UniversityValidationGuard } from './guards/university-validation.guard';
import { CsrfModule } from './csrf/csrf.module';
import { JwtModule } from './jwt/jwt.module';
import { TotpService } from '../totp/totp.service';
import { RedisModule } from '../redis/redis.module';

@Module({
  imports: [ConfigModule, CsrfModule, JwtModule, RedisModule, BullModule.registerQueue({ name: ACCOUNT_MERGE_QUEUE })],
  controllers: [AuthController, ApplicationVisibilityController, AccountLinkingController, AdminAccountMergeController],
  providers: [
    ApplicationVisibilityService,
    KeycloakService,
    UserService,
    UserSchemaReconciliationService,
    EventManagerProfileSyncService,
    AccountLinkingService,
    AccountLinkingProcessor,
    FileValidationService,
    RateLimitService,
    AccountPermissionService,
    TotpService,
    AccountPermissionGuard,
    AuthGuard,
    CurrentUserGuard,
    DiscordAdminGuard,
    KeycloakRoleGuard,
    UniversityValidationGuard,
  ],
  exports: [
    UserService,
    UserSchemaReconciliationService,
    KeycloakService,
    EventManagerProfileSyncService,
    AccountLinkingService,
    FileValidationService,
    RateLimitService,
    AccountPermissionService,
    AccountPermissionGuard,
    AuthGuard,
    CurrentUserGuard,
    DiscordAdminGuard,
    KeycloakRoleGuard,
    UniversityValidationGuard,
    CsrfModule,
  ],
})
export class AuthModule {}
