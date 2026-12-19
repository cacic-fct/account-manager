import { CookieBanner, createCookieBanner, hasAcceptedCookieBanner, saveAcceptedCookieBanner } from './cookie-banner';

describe('CookieBanner', () => {
  const cookieStore = new Map<string, string>();
  const localStorageStore = new Map<string, string>();
  const mountedNodes = new Set<object>();

  beforeEach(() => {
    cookieStore.clear();
    localStorageStore.clear();
    mountedNodes.clear();

    Object.defineProperty(globalThis, 'document', {
      configurable: true,
      value: {
        body: { appendChild: (node: object) => mountedNodes.add(node) },
        createElement: () => ({
          setAttribute: jest.fn(),
          querySelector: () => null,
          remove() {
            mountedNodes.delete(this);
          },
        }),
        get cookie(): string {
          return Array.from(cookieStore.entries())
            .map(([name, value]) => `${name}=${value}`)
            .join('; ');
        },
        set cookie(value: string) {
          const [cookiePair, ...attributes] = value.split(';');
          const [name, cookieValue = ''] = cookiePair.split('=');
          const isExpired = attributes.some((attribute) => attribute.trim().toLowerCase() === 'max-age=0');

          if (isExpired) {
            cookieStore.delete(name);
            return;
          }

          cookieStore.set(name, cookieValue);
        },
      },
    });

    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        clear: () => localStorageStore.clear(),
        getItem: (key: string) => localStorageStore.get(key) ?? null,
        setItem: (key: string, value: string) => {
          localStorageStore.set(key, value);
        },
      },
    });
  });

  it('creates a banner instance without auto mounting', () => {
    const banner = createCookieBanner({ autoMount: false });

    expect(banner).toBeInstanceOf(CookieBanner);

    banner.destroy();
  });

  it.each([false, true])('mounts once with concurrent initialization and explicit show=%s', async (show) => {
    const decision = Promise.withResolvers<boolean>();
    const banner = createCookieBanner({ autoMount: false, shouldShow: () => decision.promise });
    const pending = [banner.init(), banner.init()];
    if (show) {
      banner.show();
      expect(mountedNodes.size).toBe(1);
    }
    decision.resolve(true);
    await Promise.all(pending);
    expect(mountedNodes.size).toBe(1);

    banner.destroy();
    expect(mountedNodes.size).toBe(0);
  });

  it.each(['hide', 'destroy'] as const)(
    'invalidates pending visibility after %s and allows fresh initialization',
    async (teardown) => {
      const stale = Promise.withResolvers<boolean>();
      const started = Promise.withResolvers<void>();
      let firstDecision = true;
      const banner = createCookieBanner({
        autoMount: false,
        shouldShow: () => {
          if (!firstDecision) {
            return true;
          }
          firstDecision = false;
          started.resolve();
          return stale.promise;
        },
      });
      const pending = banner.init();
      await started.promise;
      banner[teardown]();
      await banner.init();
      expect(mountedNodes.size).toBe(1);
      banner[teardown]();

      stale.resolve(true);
      await pending;
      expect(mountedNodes.size).toBe(0);
    },
  );

  it('stores acceptance in a cookie and localStorage', () => {
    saveAcceptedCookieBanner();

    expect(hasAcceptedCookieBanner()).toBe(true);
    expect(globalThis.localStorage?.getItem('cacic.cookieBanner.accepted')).toBe('true');
    expect(document.cookie).toContain('cacic_cookie_banner_accepted=true');
  });

  it('uses the acceptance cookie before localStorage', () => {
    document.cookie = 'cacic_cookie_banner_accepted=true; Max-Age=31536000; path=/; SameSite=Lax';

    expect(hasAcceptedCookieBanner()).toBe(true);
    expect(globalThis.localStorage?.getItem('cacic.cookieBanner.accepted')).toBeNull();
  });
});
