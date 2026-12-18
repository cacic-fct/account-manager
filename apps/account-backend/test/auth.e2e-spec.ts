import { ConfigService } from '@nestjs/config';
import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AuthController } from '../src/auth/auth.controller';
import { CsrfController } from '../src/auth/csrf/csrf.controller';
import { CsrfGuard } from '../src/auth/csrf/csrf.guard';
import { CsrfService } from '../src/auth/csrf/csrf.service';
import { AuthGuard } from '../src/auth/guards/auth.guard';
import { CurrentUserGuard } from '../src/auth/guards/current-user.guard';
import { AccountPermissionService } from '../src/auth/services/account-permission.service';
import { ApplicationVisibilityService } from '../src/auth/services/application-visibility.service';
import { KeycloakService } from '../src/auth/services/keycloak.service';
import { UserService } from '../src/auth/services/user.service';
import { TotpService } from '../src/totp/totp.service';
import { TotpController } from '../src/totp/totp.controller';
import { RedisService } from '../src/redis/redis.service';
import { KeycloakConnectionException } from '../src/auth/exceptions/keycloak-connection.exception';
import { createAuthTestConfigService, createKeycloakUser, createUserServiceFake } from './auth-test-helpers';
import { configureAccountBackendTestApp } from './support/account-backend-test-app';

describe('Authentication (fast e2e)', () => {
  let app: INestApplication<App>;
  let keycloakService: {
    getAuthUrl: jest.Mock<ReturnType<KeycloakService['getAuthUrl']>, Parameters<KeycloakService['getAuthUrl']>>;
    exchangeCodeForTokens: jest.Mock<
      ReturnType<KeycloakService['exchangeCodeForTokens']>,
      Parameters<KeycloakService['exchangeCodeForTokens']>
    >;
    exchangePasswordForTokens: jest.Mock<
      ReturnType<KeycloakService['exchangePasswordForTokens']>,
      Parameters<KeycloakService['exchangePasswordForTokens']>
    >;
    getUserInfo: jest.Mock<ReturnType<KeycloakService['getUserInfo']>, Parameters<KeycloakService['getUserInfo']>>;
    getUserBasicInfo: jest.Mock<
      ReturnType<KeycloakService['getUserBasicInfo']>,
      Parameters<KeycloakService['getUserBasicInfo']>
    >;
    getEndSessionUrl: jest.Mock<
      ReturnType<KeycloakService['getEndSessionUrl']>,
      Parameters<KeycloakService['getEndSessionUrl']>
    >;
    logout: jest.Mock<ReturnType<KeycloakService['logout']>, Parameters<KeycloakService['logout']>>;
  };

  beforeAll(async () => {
    keycloakService = {
      exchangeCodeForTokens: jest
        .fn<
          ReturnType<KeycloakService['exchangeCodeForTokens']>,
          Parameters<KeycloakService['exchangeCodeForTokens']>
        >()
        .mockResolvedValue({
          access_token: 'access-token:aluno@unesp.br',
          refresh_token: 'refresh-token:aluno@unesp.br',
          id_token: 'id-token:aluno@unesp.br',
        }),
      logout: jest
        .fn<ReturnType<KeycloakService['logout']>, Parameters<KeycloakService['logout']>>()
        .mockResolvedValue(undefined),
      getAuthUrl: jest.fn((_redirectUri, state = '', options = {}) => {
        const url = new URL('http://keycloak.test/realms/cacic-sso/protocol/openid-connect/auth');
        url.searchParams.set('client_id', 'cacic-account-manager');
        url.searchParams.set('state', state);
        if (options.codeChallenge) {
          url.searchParams.set('code_challenge', options.codeChallenge);
        }
        if (options.prompt) {
          url.searchParams.set('prompt', options.prompt);
        }
        if (options.maxAge !== undefined) {
          url.searchParams.set('max_age', String(options.maxAge));
        }
        return url.toString();
      }),
      exchangePasswordForTokens: jest.fn<
        ReturnType<KeycloakService['exchangePasswordForTokens']>,
        Parameters<KeycloakService['exchangePasswordForTokens']>
      >((email) => {
        if (email === 'bad@unesp.br') {
          return Promise.reject(new Error('invalid_grant'));
        }

        return Promise.resolve({
          access_token: `access-token:${email}`,
          refresh_token: `refresh-token:${email}`,
          id_token: `id-token:${email}`,
          refresh_expires_in: 3600,
        });
      }),
      getUserInfo: jest.fn<ReturnType<KeycloakService['getUserInfo']>, Parameters<KeycloakService['getUserInfo']>>(
        (token) => {
          const email = token.replace('access-token:', '');
          if (email === 'externo@gmail.com') {
            return Promise.resolve(
              createKeycloakUser({
                sub: '44444444-4444-4444-4444-444444444444',
                email,
                name: 'Usuario Externo',
              }),
            );
          }

          return Promise.resolve(
            createKeycloakUser({
              sub: '22222222-2222-2222-2222-222222222222',
              email: 'aluno@unesp.br',
              name: 'Aluno Unesp',
            }),
          );
        },
      ),
      getUserBasicInfo: jest
        .fn<ReturnType<KeycloakService['getUserBasicInfo']>, Parameters<KeycloakService['getUserBasicInfo']>>()
        .mockResolvedValue({ id: '22222222-2222-2222-2222-222222222222', enabled: true }),
      getEndSessionUrl: jest
        .fn<ReturnType<KeycloakService['getEndSessionUrl']>, Parameters<KeycloakService['getEndSessionUrl']>>()
        .mockReturnValue('http://keycloak.test/logout'),
    };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [AuthController, CsrfController, TotpController],
      providers: [
        AuthGuard,
        CurrentUserGuard,
        CsrfGuard,
        CsrfService,
        {
          provide: ConfigService,
          useValue: createAuthTestConfigService(),
        },
        {
          provide: KeycloakService,
          useValue: keycloakService,
        },
        {
          provide: UserService,
          useValue: createUserServiceFake(),
        },
        {
          provide: ApplicationVisibilityService,
          useValue: { list: jest.fn().mockResolvedValue([]) },
        },
        {
          provide: AccountPermissionService,
          useValue: {
            hasAccountManagerSuperAdminAccess: jest.fn().mockResolvedValue(false),
            hasAccountManagerAdminAccess: jest.fn().mockResolvedValue(false),
          },
        },
        {
          provide: TotpService,
          useValue: {
            getOrCreateSeed: jest.fn().mockResolvedValue(undefined),
            rotateSeed: jest.fn().mockResolvedValue({ seed: 'ROTATED' }),
          },
        },
        {
          provide: RedisService,
          useValue: {
            incrementWithExpiry: jest.fn().mockResolvedValue(1),
          },
        },
      ],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureAccountBackendTestApp(app, { session: true });
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  it.each(['check', 'me'])('returns 401 for /auth/%s without a session', async (endpoint) => {
    await request(app.getHttpServer())
      .get(`/api/auth/${endpoint}`)
      .expect('Cache-Control', 'no-store, private')
      .expect('Vary', /Cookie/)
      .expect('Vary', /Authorization/)
      .expect(401);
  });

  it.each(['check', 'me'])('rejects a disabled account consistently on /auth/%s', async (endpoint) => {
    const agent = request.agent(app.getHttpServer());
    await agent.post('/api/auth/password-login').send({ email: 'aluno@unesp.br', password: '1' }).expect(200);
    keycloakService.getUserBasicInfo.mockResolvedValueOnce({
      id: '22222222-2222-2222-2222-222222222222',
      email: 'aluno@unesp.br',
      enabled: false,
    });

    const response = await agent.get(`/api/auth/${endpoint}`).expect('Cache-Control', 'no-store, private').expect(403);

    expect(response.body).toMatchObject({ code: 'ACCOUNT_DISABLED', message: 'Esta conta está desativada.' });
  });

  it('returns 401 when the session account has been deleted', async () => {
    const agent = request.agent(app.getHttpServer());
    await agent.post('/api/auth/password-login').send({ email: 'aluno@unesp.br', password: '1' }).expect(200);
    keycloakService.getUserBasicInfo.mockResolvedValueOnce(null);

    await agent.get('/api/auth/check').expect(401);
  });

  it('reports a Keycloak outage as 503 and permits the session once validation recovers', async () => {
    const agent = request.agent(app.getHttpServer());
    await agent.post('/api/auth/password-login').send({ email: 'aluno@unesp.br', password: '1' }).expect(200);
    keycloakService.getUserBasicInfo.mockRejectedValueOnce(new KeycloakConnectionException());

    await agent.get('/api/auth/check').expect(503);
    await agent
      .get('/api/auth/check')
      .expect('Cache-Control', 'no-store, private')
      .expect(200)
      .expect({ isAuthenticated: true, isOnboarded: true });
  });

  it('redirects OAuth login with PKCE and safe return URL session state', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/auth/login/redirect')
      .query({
        returnTo: '/settings',
        prompt: 'none',
      })
      .expect(302);

    const location = new URL(response.headers.location);
    expect(location.origin).toBe('http://keycloak.test');
    expect(location.searchParams.get('client_id')).toBe('cacic-account-manager');
    expect(location.searchParams.get('prompt')).toBe('none');
    expect(location.searchParams.get('state')).toBeTruthy();
    expect(location.searchParams.get('code_challenge')).toBeTruthy();
  });

  it('logs in an onboarded user and persists the session', async () => {
    const agent = request.agent(app.getHttpServer());

    await agent
      .post('/api/auth/password-login')
      .send({
        email: 'ALUNO@UNESP.BR',
        password: '1',
        returnTo: '/settings',
      })
      .expect(200)
      .expect({
        success: true,
        isAuthenticated: true,
        isOnboarded: true,
        redirectUrl: 'http://localhost:4200/app/settings',
      });

    expect(keycloakService.exchangePasswordForTokens).toHaveBeenCalledWith('aluno@unesp.br', '1');
    await agent.get('/api/auth/check').expect(200).expect({
      isAuthenticated: true,
      isOnboarded: true,
    });
  });

  it('keeps non-onboarded users on onboarding', async () => {
    await request(app.getHttpServer())
      .post('/api/auth/password-login')
      .send({
        email: 'externo@gmail.com',
        password: '1',
        returnTo: '/settings',
      })
      .expect(200)
      .expect({
        success: true,
        isAuthenticated: true,
        isOnboarded: false,
        redirectUrl: 'http://localhost:4200/app/onboarding',
      });
  });

  it('rotates only after a fresh Keycloak callback with a new session CSRF token', async () => {
    const agent = request.agent(app.getHttpServer());
    await agent.post('/api/auth/password-login').send({ email: 'aluno@unesp.br', password: '1' }).expect(200);
    const csrf = await agent.get('/api/csrf/token').expect(200);
    const originalToken = (JSON.parse(csrf.text) as { csrfToken: string }).csrfToken;

    await agent.post('/api/totp/seed/rotate').set('X-CSRF-TOKEN', originalToken).send({}).expect(403);
    const login = await agent
      .get('/api/auth/login/redirect')
      .query({
        action: 'rotate-totp',
        returnTo: '/settings/security/totp?totpRotation=confirm',
      })
      .expect(302);
    const keycloakUrl = new URL(login.headers.location);
    expect(keycloakUrl.searchParams.get('prompt')).toBe('login');
    expect(keycloakUrl.searchParams.get('max_age')).toBe('0');

    await agent
      .get('/api/auth/callback')
      .query({
        code: 'fresh-login-code',
        state: keycloakUrl.searchParams.get('state'),
      })
      .expect(302)
      .expect('Location', 'http://localhost:4200/app/settings/security/totp?totpRotation=confirm');

    await agent.post('/api/totp/seed/rotate').set('X-CSRF-TOKEN', originalToken).send({}).expect(403);
    const newCsrf = await agent.get('/api/csrf/token').expect(200);
    const token = (JSON.parse(newCsrf.text) as { csrfToken: string }).csrfToken;
    await agent
      .post('/api/totp/seed/rotate')
      .set('X-CSRF-TOKEN', token)
      .send({})
      .expect(201)
      .expect({ seed: 'ROTATED' })
      .expect('Cache-Control', 'no-store, private');
    await agent.post('/api/totp/seed/rotate').set('X-CSRF-TOKEN', token).send({}).expect(403);
  });

  it('rejects invalid password credentials', async () => {
    await request(app.getHttpServer())
      .post('/api/auth/password-login')
      .send({
        email: 'bad@unesp.br',
        password: 'wrong-password',
      })
      .expect(401);
  });

  it('requires the session CSRF token before logout', async () => {
    const agent = request.agent(app.getHttpServer());

    await agent
      .post('/api/auth/password-login')
      .send({
        email: 'aluno@unesp.br',
        password: '1',
      })
      .expect(200);

    const tokenResponse = await agent.get('/api/csrf/token').expect(200);
    const tokenBody: unknown = JSON.parse(tokenResponse.text);
    if (
      typeof tokenBody !== 'object' ||
      tokenBody === null ||
      !('csrfToken' in tokenBody) ||
      typeof tokenBody.csrfToken !== 'string'
    ) {
      throw new Error('CSRF endpoint returned an invalid response');
    }

    await request(app.getHttpServer()).post('/api/auth/logout').send({}).expect(401);
    await agent.post('/api/auth/logout').send({}).expect(403);
    expect(keycloakService.logout).not.toHaveBeenCalled();
    await agent
      .post('/api/auth/logout')
      .set('X-CSRF-TOKEN', tokenBody.csrfToken)
      .send({})
      .expect(200)
      .expect({ success: true, globalLogoutComplete: true, logoutUrl: 'http://keycloak.test/logout' });
    expect(keycloakService.logout).toHaveBeenCalledWith('refresh-token:aluno@unesp.br');
    expect(keycloakService.getEndSessionUrl).toHaveBeenCalledWith(expect.any(String));
  });
  it.each(['provider unavailable', 'timeout', 'invalid_grant'])(
    'invalidates the old browser session when Keycloak fails: %s',
    async (failure) => {
      const agent = request.agent(app.getHttpServer());
      const login = await agent
        .post('/api/auth/password-login')
        .send({ email: 'aluno@unesp.br', password: '1' })
        .expect(200);
      const cookies = login.headers['set-cookie'] as unknown as string[];
      const sessionCookie = cookies.find((cookie) => cookie.startsWith('connect.sid='))?.split(';')[0];
      if (!sessionCookie) throw new Error('Missing session cookie');
      const csrf = await agent.get('/api/csrf/token').expect(200);
      keycloakService.logout.mockRejectedValueOnce(new Error(failure));

      const response = await agent
        .post('/api/auth/logout')
        .set('X-CSRF-TOKEN', (JSON.parse(csrf.text) as { csrfToken: string }).csrfToken)
        .send({})
        .expect(200);

      expect(response.body).toEqual({
        success: true,
        globalLogoutComplete: false,
        logoutUrl: 'http://keycloak.test/logout',
      });
      expect(response.headers['set-cookie']).toEqual(
        expect.arrayContaining([expect.stringContaining('connect.sid=;')]),
      );
      await request(app.getHttpServer()).get('/api/auth/me').set('Cookie', sessionCookie).expect(401);
    },
  );
});
