# Middleware Guide - Express Middleware Patterns

Complete guide to creating and using middleware in backend microservices.

## Table of Contents

- [Authentication Middleware](#authentication-middleware)
- [Audit Middleware with AsyncLocalStorage](#audit-middleware-with-asynclocalstorage)
- [Error Boundary Middleware](#error-boundary-middleware)
- [Validation Middleware](#validation-middleware)
- [Composable Middleware](#composable-middleware)
- [Middleware Ordering](#middleware-ordering)

---

### AuthMiddleware & AdminLevelMiddleware

**Pattern Source:** [AUTH_TOKEN_GUIDE.md](../../../AUTH_TOKEN_GUIDE.md)

```typescript
import { cacheService } from '../services/cacheService';
import { userService } from '../services/userService';

export class AuthMiddleware {
  /**
   * Verifies Access Token, performs Silent Refresh if expired,
   * validates CSRF for state-changing requests, and uses caching
   * to reduce database load.
   */
  static async authenticate(req: Request, res: Response, next: NextFunction): Promise<void> {
    const { accessToken, refreshToken, CSRFToken } = req.cookies;

    // 1. Double Submit Cookie Verification for POST/PUT/DELETE
    if (['POST', 'PUT', 'DELETE', 'PATCH'].includes(req.method)) {
      const csrfHeader = req.headers['x-csrf-token'];
      if (!csrfHeader || csrfHeader !== CSRFToken) {
        return res.status(403).json({ error: 'CSRF token mismatch' });
      }
    }

    try {
      let decodedUser: any = null;

      // 2. Access Token Verification
      if (accessToken) {
        decodedUser = jwt.verify(accessToken, config.auth.accessTokenSecret);
      }
      // 3. Silent Refresh if Access Token is missing/expired
      else if (refreshToken) {
        const decodedRefresh = jwt.verify(refreshToken, config.auth.refreshTokenSecret);

        // Issue new tokens (Access, Refresh, CSRF)
        const newTokens = await AuthUtils.generateAuthTokens(decodedRefresh.id);
        AuthUtils.setAuthCookies(res, newTokens);

        decodedUser = decodedRefresh;
      }

      if (!decodedUser) {
        throw new Error('No valid tokens provided');
      }

      // 4. Cache processing to reduce DB load
      const cacheKey = `user:session:${decodedUser.id}`;
      let userInfo = await cacheService.get(cacheKey);

      if (!userInfo) {
        // If not in cache, hit DB and then cache it
        userInfo = await userService.findById(decodedUser.id);
        // Cache user info (e.g., for the duration of the access token: 10 mins)
        await cacheService.set(cacheKey, userInfo, 600);
      }

      res.locals.user = userInfo;
      return next();
    } catch (error) {
      return res.status(401).json({
        success: false,
        error: { message: 'Authentication required', code: 'UNAUTHORIZED' }
      });
    }
  }
}

export class AdminLevelMiddleware {
  /**
   * Validates that the authenticated user possesses admin privileges.
   * Must be called AFTER AuthMiddleware.authenticate.
   */
  static requireAdmin(req: Request, res: Response, next: NextFunction): void {
    const user = res.locals.user;

    if (!user || user.role !== 'ADMIN') {
      return res.status(403).json({
        success: false,
        error: { message: 'Admin privileges required', code: 'FORBIDDEN' }
      });
    }

    return next();
  }
}
```

---

## Audit Middleware with AsyncLocalStorage

### Excellent Pattern from Blog API

**File:** `/form/src/middleware/auditMiddleware.ts`

```typescript
import { AsyncLocalStorage } from 'async_hooks';

export interface AuditContext {
  userId: string;
  userName?: string;
  impersonatedBy?: string;
  sessionId?: string;
  timestamp: Date;
  requestId: string;
}

export const auditContextStorage = new AsyncLocalStorage<AuditContext>();

export function auditMiddleware(req: Request, res: Response, next: NextFunction): void {
  const context: AuditContext = {
    userId: res.locals.user?.id || 'anonymous',
    userName: res.locals.user?.loginId,
    impersonatedBy: res.locals.isImpersonating ? res.locals.originalUserId : undefined,
    timestamp: new Date(),
    requestId: req.id || uuidv4()
  };

  auditContextStorage.run(context, () => {
    next();
  });
}

// Getter for current context
export function getAuditContext(): AuditContext | null {
  return auditContextStorage.getStore() || null;
}
```

**Benefits:**

- Context propagates through entire request
- No need to pass context through every function
- Automatically available in services, repositories
- Type-safe context access

**Usage in Services:**

```typescript
import { getAuditContext } from '../middleware/auditMiddleware';

async function someOperation() {
  const context = getAuditContext();
  console.log('Operation by:', context?.userId);
}
```

---

## Error Boundary Middleware

### Comprehensive Error Handler

**File:** `/form/src/middleware/errorBoundary.ts`

```typescript
export function errorBoundary(error: Error, req: Request, res: Response, next: NextFunction): void {
  // Determine status code
  const statusCode = getStatusCodeForError(error);
  const traceId = res.locals?.traceId || req.id;

  // Capture to custom Pino logger
  logger.error({
    method: req.method,
    path: req.originalUrl,
    status: statusCode,
    duration: Date.now() - (res.locals.startTime || Date.now()),
    traceId: traceId,
    userId: res.locals?.claims?.userId,
    query: req.query,
    params: req.params,
    body: req.body,
    error_type: error.name,
    error_details: {
      message: error.message,
      stack: error.stack
    }
  });

  // User-friendly response
  res.status(statusCode).json({
    success: false,
    status: statusCode,
    error: {
      message: getUserFriendlyMessage(error),
      code: error.name,
      timestamp: new Date().toISOString(),
      traceId: traceId
    }
  });
}

// Async wrapper
export function asyncErrorWrapper(handler: (req: Request, res: Response, next: NextFunction) => Promise<any>) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      await handler(req, res, next);
    } catch (error) {
      next(error);
    }
  };
}
```

---

## Composable Middleware

### withAuthAndAudit Pattern

```typescript
export function withAuthAndAudit(...authMiddleware: any[]) {
  return [...authMiddleware, auditMiddleware];
}

// Usage - applying both middlewares
router.post('/:formID/submit', AuthMiddleware.authenticate, AdminLevelMiddleware.requireAdmin, auditMiddleware, async (req, res) => controller.submit(req, res));
```

---

## Middleware Ordering

### Critical Order (Must Follow)

```typescript
// 1. Pino request logger (FIRST)
app.use(requestLogger);

// 2. Body parsing
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// 3. Cookie parsing
app.use(cookieParser());

// 4. Global Auth (Optional: Usually applied per-route rather than globally)
// app.use(AuthMiddleware.authenticate);

// 5. Routes registered here
app.use('/api/users', userRoutes);

// 6. Error handler (AFTER routes)
app.use(errorBoundary);
```

**Rule:** Error handlers MUST be registered AFTER all routes!

---

**Related Files:**

- SKILL.md
- [authentication-and-authorization.md](authentication-and-authorization.md)
- [api-design-standards.md](api-design-standards.md)
- [async-and-errors.md](async-and-errors.md)
- [routing-and-controllers.md](routing-and-controllers.md)
