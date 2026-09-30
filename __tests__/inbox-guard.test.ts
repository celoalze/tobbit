import { isAllowedPdsUrl } from '../api/inbox';

describe('inbox BFF pdsUrl guard', () => {
  it('aceita PDS públicos https', () => {
    expect(isAllowedPdsUrl('https://bsky.social')).toBe(true);
    expect(isAllowedPdsUrl('https://morel.us-east.host.bsky.network')).toBe(true);
    expect(isAllowedPdsUrl('https://pds.example.com/')).toBe(true);
  });

  it('rejeita esquemas inseguros e hosts privados', () => {
    expect(isAllowedPdsUrl('http://bsky.social')).toBe(false);
    expect(isAllowedPdsUrl('http://localhost:3000')).toBe(false);
    expect(isAllowedPdsUrl('https://localhost/xrpc')).toBe(false);
    expect(isAllowedPdsUrl('https://127.0.0.1/')).toBe(false);
    expect(isAllowedPdsUrl('https://10.0.0.5/')).toBe(false);
    expect(isAllowedPdsUrl('https://192.168.1.1/')).toBe(false);
    expect(isAllowedPdsUrl('https://172.16.0.1/')).toBe(false);
    expect(isAllowedPdsUrl('https://169.254.169.254/')).toBe(false);
    expect(isAllowedPdsUrl('not-a-url')).toBe(false);
    expect(isAllowedPdsUrl(undefined)).toBe(false);
    expect(isAllowedPdsUrl(123)).toBe(false);
  });
});
