import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppController } from '../src/app.controller';
import { AppService } from '../src/app.service';
import { KeycloakService } from '../src/auth/services/keycloak.service';
import { S3Service } from '../src/common/services/s3.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { RedisService } from '../src/redis/redis.service';
import { ExternalVerificationResilienceService } from '../src/university-validation/services/external-verification-resilience.service';
import { configureAccountBackendTestApp } from './support/account-backend-test-app';

describe('AppController (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [
        AppService,
        { provide: RedisService, useValue: {} },
        { provide: ExternalVerificationResilienceService, useValue: {} },
        { provide: PrismaService, useValue: {} },
        { provide: KeycloakService, useValue: {} },
        { provide: S3Service, useValue: {} },
      ],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureAccountBackendTestApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('/ (GET)', () => {
    return request(app.getHttpServer()).get('/api').expect(200).expect('Hello World!');
  });
});
