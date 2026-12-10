/**
 * Permission policy, scanner side (docs/CONTRACT.md section 3.1).
 * The allow-list is exact-origin, default-deny, and re-checked on every redirect.
 */
import { describe, expect, it } from 'vitest';
import { createPermissionPolicy } from '../src/policy';
import { DESKTOP, makeConfig } from './support/builders';

const config = makeConfig({
  allowList: [
    { origin: 'https://example.com' },
    { origin: 'https://docs.example.org:8443', pathPrefix: '/guide/' },
  ],
});
const policy = () => createPermissionPolicy(config);
const scanReq = (url: string) => ({ url, viewport: DESKTOP, wcagTags: ['wcag2a'] });

describe('scanner allow-list: what is allowed', () => {
  it.each([
    'https://example.com/',
    'https://example.com/a/b?x=1#frag',
    'https://EXAMPLE.com/Mixed/Case',
    'https://docs.example.org:8443/guide/intro',
  ])('allows %s', (url) => {
    expect(policy().checkScan(scanReq(url))).toEqual({ allowed: true });
  });
});

describe('scanner allow-list: denied by default', () => {
  it.each([
    ['other host', 'https://evil.test/'],
    ['subdomain of an allowed host', 'https://docs.example.com/'],
    ['allowed host as a prefix of another', 'https://example.com.evil.test/'],
    ['allowed host in the path', 'https://evil.test/@example.com'],
    ['allowed host as userinfo of another host', 'https://example.com@evil.test/'],
    ['port mismatch', 'https://example.com:8443/'],
    ['trailing-dot host', 'https://example.com./'],
    ['http when the rule says https', 'http://example.com/'],
    ['path outside the rule prefix', 'https://docs.example.org:8443/admin'],
    ['prefix without the trailing slash', 'https://docs.example.org:8443/guidebook'],
    ['dot-dot escape from the prefix', 'https://docs.example.org:8443/guide/../admin'],
    ['encoded dot-dot escape from the prefix', 'https://docs.example.org:8443/guide/%2e%2e/admin'],
    ['homograph host (Cyrillic a)', 'https://ex\u0430mple.com/'],
    ['cloud metadata address', 'http://169.254.169.254/latest/meta-data/'],
    ['localhost', 'http://localhost:3000/'],
    ['loopback IPv4', 'http://127.0.0.1/'],
    ['loopback IPv6', 'http://[::1]/'],
  ])('denies %s', (_name, url) => {
    expect(policy().checkScan(scanReq(url))).toMatchObject({ allowed: false, code: 'URL_NOT_ALLOW_LISTED' });
  });

  it.each([
    'file:///etc/passwd',
    'javascript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'ftp://example.com/',
    'chrome://settings',
    'about:blank',
  ])('denies the non-web scheme in %s', (url) => {
    expect(policy().checkScan(scanReq(url))).toMatchObject({ allowed: false, code: 'URL_SCHEME_NOT_ALLOWED' });
  });

  it.each(['', 'not a url', 'https://', '//example.com/', 'https://exa mple.com/', 'https://user:pass@example.com/'])(
    'denies the malformed or credential-bearing URL %j',
    (url) => {
      expect(policy().checkScan(scanReq(url))).toMatchObject({ allowed: false, code: 'URL_MALFORMED' });
    },
  );

  it('explains every denial in words and never throws', () => {
    const d = policy().checkScan(scanReq('https://evil.test/'));
    expect(d.allowed).toBe(false);
    if (!d.allowed) expect(d.message.length).toBeGreaterThan(10);
  });
});

describe('scanner allow-list: redirects and navigations are re-checked', () => {
  it('allows a hop that stays on the allow-list', () => {
    expect(policy().checkNavigation('https://example.com/', 'https://example.com/login')).toEqual({ allowed: true });
  });

  it.each([
    'https://evil.test/',
    'http://example.com/',
    'javascript:void(0)',
    'file:///etc/passwd',
    'data:text/html,hi',
    'not a url',
  ])('denies a hop from an allowed page to %s', (to) => {
    expect(policy().checkNavigation('https://example.com/', to)).toMatchObject({
      allowed: false,
      code: 'REDIRECT_NOT_ALLOW_LISTED',
    });
  });
});

describe('the allow-list belongs to the config, not to anything a page can say', () => {
  it('returns the same answer however many times and in whatever order it is asked', () => {
    const p = policy();
    const first = p.checkScan(scanReq('https://evil.test/'));
    p.checkScan(scanReq('https://example.com/'));
    expect(p.checkScan(scanReq('https://evil.test/'))).toEqual(first);
  });

  it('is frozen: the returned policy cannot be widened at run time', () => {
    const p = policy();
    expect(Object.isFrozen(p)).toBe(true);
  });
});
