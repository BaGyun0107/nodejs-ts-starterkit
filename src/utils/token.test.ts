import { generateAccessToken, generateRefreshToken, generateCSRFToken } from '@/utils/token';
import { config } from '@/config/unifiedConfig';
import jwt from 'jsonwebtoken';

describe('Token Utilities', () => {
  it('should generate a valid access token', () => {
    const payload = { userId: '123' };
    const token = generateAccessToken(payload);
    
    expect(token).toBeDefined();
    
    // Validate it can be decoded with the correct secret
    const decoded = jwt.verify(token, config.auth.accessTokenSecret) as any;
    expect(decoded.userId).toBe('123');
  });

  it('should generate a valid refresh token', () => {
    const payload = { userId: '123' };
    const token = generateRefreshToken(payload, false);
    
    expect(token).toBeDefined();
    
    const decoded = jwt.verify(token, config.auth.refreshTokenSecret) as any;
    expect(decoded.userId).toBe('123');
  });

  it('should generate a CSRF token', () => {
    const token = generateCSRFToken();
    expect(token).toBeDefined();
    expect(typeof token).toBe('string');
    expect(token.length).toBeGreaterThan(0);
  });
});
