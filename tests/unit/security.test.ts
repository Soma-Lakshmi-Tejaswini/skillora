import type { Request } from 'express';
import { describe, expect, it } from 'vitest';
import {
  isCookieMutationOriginValid,
  isValidShareSlug,
  sanitizeHttpUrl,
} from '../../server/security.ts';
import { sanitizeExternalUrl } from '../../src/utils/url.ts';

function mockReq(overrides: Partial<Request> & { headers?: Record<string, string> }): Request {
  return {
    method: 'POST',
    headers: {},
    ...overrides,
  } as unknown as Request;
}

describe('Security Hardening Helpers', () => {
  it('allows only http/https URLs and blocks dangerous schemes on both server and client', () => {
    expect(sanitizeHttpUrl('https://skillora.dev/jobs/123')).toBe('https://skillora.dev/jobs/123');
    expect(sanitizeExternalUrl('http://localhost:3000/apply')).toBe('http://localhost:3000/apply');

    const dangerous = [
      'javascript:alert(1)',
      'JAVASCRIPT:fetch("//evil.test")',
      'data:text/html,<script>alert(1)</script>',
      'vbscript:msgbox("xss")',
      'file:///etc/passwd',
      '   ',
      'not-a-valid-url',
    ];
    for (const url of dangerous) {
      expect(sanitizeHttpUrl(url)).toBeUndefined();
      expect(sanitizeExternalUrl(url)).toBeUndefined();
    }
  });

  it('validates public share slugs strictly against path traversal and special characters', () => {
    expect(isValidShareSlug('aarav-mehta-demo')).toBe(true);
    expect(isValidShareSlug('student_profile_2026')).toBe(true);
    expect(isValidShareSlug('../etc/passwd')).toBe(false);
    expect(isValidShareSlug('ab')).toBe(false);
    expect(isValidShareSlug('bad slug!')).toBe(false);
  });

  it('verifies Origin and Referer host matching on cookie-authenticated mutations', () => {
    expect(
      isCookieMutationOriginValid(
        mockReq({
          method: 'GET',
          headers: { host: 'app.skillora.dev', origin: 'https://evil.test' },
        })
      )
    ).toBe(true);

    expect(
      isCookieMutationOriginValid(
        mockReq({
          method: 'POST',
          headers: {
            host: 'app.skillora.dev',
            origin: 'https://evil.test',
            authorization: 'Bearer token123',
          },
        })
      )
    ).toBe(true);

    expect(
      isCookieMutationOriginValid(
        mockReq({
          method: 'POST',
          headers: {
            host: 'app.skillora.dev',
            origin: 'https://app.skillora.dev',
          },
        })
      )
    ).toBe(true);

    expect(
      isCookieMutationOriginValid(
        mockReq({
          method: 'POST',
          headers: {
            host: 'app.skillora.dev',
            origin: 'https://evil.test',
          },
        })
      )
    ).toBe(false);

    expect(
      isCookieMutationOriginValid(
        mockReq({
          method: 'DELETE',
          headers: {
            host: 'app.skillora.dev',
            referer: 'https://evil.test/csrf.html',
          },
        })
      )
    ).toBe(false);
  });
});
