# Routing and Controllers - Best Practices

Complete guide to clean route definitions and controller patterns.

## Table of Contents

- [Routes: Routing Only](#routes-routing-only)
- [BaseController Pattern](#basecontroller-pattern)
- [Good Examples](#good-examples)
- [Anti-Patterns](#anti-patterns)
- [Refactoring Guide](#refactoring-guide)
- [Error Handling](#error-handling)
- [HTTP Status Codes](#http-status-codes)

---

## Routes: Routing Only

### The Golden Rule

**BaseController Pattern:**

- Consistent error handling across all controllers
- Pino logging for errors and requests
- Standardized JSON responses
- Traceability via traceId for Loki/Grafanallers

**Routes should NEVER:**

- ❌ Contain business logic
- ❌ Access database directly
- ❌ Implement validation logic (use Zod + controller)
- ❌ Format complex responses
- ❌ Handle complex error scenarios

### Clean Route Pattern

```typescript
// routes/userRoutes.ts
import { Router } from 'express';
import { UserController } from '../controllers/UserController';
import { auditMiddleware } from '../middleware/auditMiddleware';

const router = Router();
const controller = new UserController();

// ✅ CLEAN: Route definition only
router.get('/:id', AuthMiddleware.authenticate, AdminLevelMiddleware.requireAdmin, auditMiddleware, async (req, res) => controller.getUser(req, res));

router.post('/', AuthMiddleware.authenticate, AdminLevelMiddleware.requireAdmin, auditMiddleware, async (req, res) => controller.createUser(req, res));

router.put('/:id', AuthMiddleware.authenticate, AdminLevelMiddleware.requireAdmin, auditMiddleware, async (req, res) => controller.updateUser(req, res));

export default router;
```

**Key Points:**

- Each route: method, path, middleware chain, controller delegation
- No try-catch needed (controller handles errors)
- Clean, readable, maintainable
- Easy to see all endpoints at a glance

---

## BaseController Pattern

### Why BaseController?

**Benefits:**

- Consistent error handling across all controllers
- Automatic Sentry integration
- Standardized response formats
- Reusable helper methods
- Performance tracking utilities
- Logging and breadcrumb helpers

### BaseController Pattern (Template)

```typescript
export abstract class BaseController {
  /**
   * Handle errors and capture into the standardized Pino JSON logger
   */
  protected handleError(error: unknown, res: Response, req: Request, context: string, statusCode = 500): void {
    const traceId = res.locals?.traceId || req.id || 'unknown_trace';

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
      operation: context,
      error_details: {
        message: error instanceof Error ? error.message : 'An error occurred',
        stack: error instanceof Error ? error.stack : undefined
      }
    });

    res.status(statusCode).json({
      success: false,
      status: statusCode,
      error: {
        code: statusCode === 500 ? 'internal_server_error' : 'request_error',
        message: error instanceof Error ? error.message : 'An error occurred',
        timestamp: new Date().toISOString(),
        traceId: traceId
      }
    });
  }

  /**
   * Handle success responses
   */
  protected handleSuccess<T>(res: Response, data: T, message?: string, statusCode = 200): void {
    res.status(statusCode).json({
      success: true,
      status: statusCode,
      ...(message && { message }),
      data
    });
  }

  /**
   * Validate required fields
   */
  protected validateRequest(required: string[], actual: Record<string, any>, res: Response, req: Request): boolean {
    const missing = required.filter(field => !actual[field]);

    if (missing.length > 0) {
      const traceId = res.locals?.traceId || req.id;

      logger.warn(
        {
          method: req.method,
          path: req.originalUrl,
          traceId: traceId,
          status: 400,
          duration: Date.now() - (res.locals.startTime || Date.now()),
          missing_fields: missing,
          query: req.query,
          params: req.params,
          body: req.body
        },
        'Missing required fields in request'
      );

      res.status(400).json({
        success: false,
        status: 400,
        error: {
          code: 'validation_error',
          message: 'Missing required fields',
          timestamp: new Date().toISOString(),
          details: missing.map(field => ({
            field,
            message: `Must provide ${field}`,
            code: 'missing_field'
          }))
        }
      });
      return false;
    }
    return true;
  }
}
```

### Using BaseController

```typescript
// controllers/UserController.ts
import { Request, Response } from 'express';
import { BaseController } from './BaseController';
import { UserService } from '../services/userService';
import { createUserSchema } from '../validators/userSchemas';
import { logger } from '../utils/logger';

export class UserController extends BaseController {
  private userService: UserService;

  constructor() {
    super();
    this.userService = new UserService();
  }

  async getUser(req: Request, res: Response): Promise<void> {
    try {
      const user = await this.userService.findById(req.params.id);

      if (!user) {
        return this.handleError(new Error('User not found'), res, req, 'getUser', 404);
      }

      this.handleSuccess(res, user);
    } catch (error) {
      this.handleError(error, res, req, 'getUser');
    }
  }

  async createUser(req: Request, res: Response): Promise<void> {
    try {
      const validated = createUserSchema.parse(req.body);

      const user = await this.userService.create(validated);

      this.handleSuccess(res, user, 'User created successfully', 201);
    } catch (error) {
      this.handleError(error, res, req, 'createUser');
    }
  }

  async updateUser(req: Request, res: Response): Promise<void> {
    try {
      const validated = updateUserSchema.parse(req.body);
      const user = await this.userService.update(req.params.id, validated);
      this.handleSuccess(res, user, 'User updated');
    } catch (error) {
      this.handleError(error, res, req, 'updateUser');
    }
  }
}
```

**Benefits:**

- Consistent error handling
- Automatic structured Pino JSON logging
- Performance tracking integration
- Clean, readable code
- Easy to test

---

## Good Examples

### Example 1: Email Notification Routes (Excellent ✅)

**File:** `/email/src/routes/notificationRoutes.ts`

```typescript
import { Router } from 'express';
import { NotificationController } from '../controllers/NotificationController';

const router = Router();
const controller = new NotificationController();

// ✅ EXCELLENT: Clean delegation
router.get('/', AuthMiddleware.authenticate, AdminLevelMiddleware.requireAdmin, async (req, res) => controller.getNotifications(req, res));

router.post('/', AuthMiddleware.authenticate, AdminLevelMiddleware.requireAdmin, async (req, res) => controller.createNotification(req, res));

router.put('/:id/read', AuthMiddleware.authenticate, AdminLevelMiddleware.requireAdmin, async (req, res) => controller.markAsRead(req, res));

export default router;
```

**What Makes This Excellent:**

- Zero business logic in routes
- Clear middleware chain
- Consistent pattern
- Easy to understand

### Example 2: Proxy Routes with Validation (Good ✅)

**File:** `/form/src/routes/proxyRoutes.ts`

```typescript
import { z } from 'zod';

const createProxySchema = z.object({
  originalUserID: z.string().min(1),
  proxyUserID: z.string().min(1),
  startsAt: z.string().datetime(),
  expiresAt: z.string().datetime()
});

router.post('/', AuthMiddleware.authenticate, AdminLevelMiddleware.requireAdmin, async (req, res) => {
  try {
    const validated = createProxySchema.parse(req.body);
    const proxy = await proxyService.createProxyRelationship(validated);
    res.status(201).json({ success: true, status: 201, data: proxy });
  } catch (error) {
    handler.handleException(res, error);
  }
});
```

**What Makes This Good:**

- Zod validation
- Delegates to service
- Proper HTTP status codes
- Error handling

**Could Be Better:**

- Move validation to controller
- Use BaseController

---

## Anti-Patterns

### Anti-Pattern 1: Business Logic in Routes (Bad ❌)

**File:** `/form/src/routes/responseRoutes.ts` (actual production code)

```typescript
// ❌ ANTI-PATTERN: 200+ lines of business logic in route
router.post('/:formID/submit', async (req: Request, res: Response) => {
  try {
    const username = res.locals.claims.preferred_username;
    const responses = req.body.responses;
    const stepInstanceId = req.body.stepInstanceId;

    // ❌ Permission checking in route
    const userId = await userProfileService.getProfileByEmail(username).then(p => p.id);
    const canComplete = await permissionService.canCompleteStep(userId, stepInstanceId);
    if (!canComplete) {
      return res.status(403).json({
        success: false,
        status: 403,
        error: {
          code: 'forbidden',
          message: 'No permission',
          timestamp: new Date().toISOString()
        }
      });
    }

    // ❌ Workflow logic in route
    const { createWorkflowEngine, CompleteStepCommand } = require('../workflow/core/WorkflowEngineV3');
    const engine = await createWorkflowEngine();
    const command = new CompleteStepCommand(stepInstanceId, userId, responses, additionalContext);
    const events = await engine.executeCommand(command);

    // ❌ Impersonation handling in route
    if (res.locals.isImpersonating) {
      impersonationContextStore.storeContext(stepInstanceId, {
        originalUserId: res.locals.originalUserId,
        effectiveUserId: userId
      });
    }

    // ❌ Response processing in route
    const post = await PrismaService.main.post.findUnique({
      where: { id: postData.id },
      include: { comments: true }
    });

    // ❌ Permission check in route
    await checkPostPermissions(post, userId);

    // ... 100+ more lines of business logic

    res.json({ success: true, status: 200, data: result });
  } catch (e) {
    handler.handleException(res, e);
  }
});
```

**Why This Is Terrible:**

- 200+ lines of business logic
- Hard to test (requires HTTP mocking)
- Hard to reuse (tied to route)
- Mixed responsibilities
- Difficult to debug
- Performance tracking difficult

### How to Refactor (Step-by-Step)

**Step 1: Create Controller**

```typescript
// controllers/PostController.ts
export class PostController extends BaseController {
  private postService: PostService;

  constructor() {
    super();
    this.postService = new PostService();
  }

  async createPost(req: Request, res: Response): Promise<void> {
    try {
      const validated = createPostSchema.parse({
        ...req.body
      });

      const result = await this.postService.createPost(validated, res.locals.userId);

      this.handleSuccess(res, result, 'Post created successfully');
    } catch (error) {
      this.handleError(error, res, req, 'createPost');
    }
  }
}
```

**Step 2: Create Service**

```typescript
// services/postService.ts
export class PostService {
  async createPost(data: CreatePostDTO, userId: string): Promise<PostResult> {
    // Permission check
    const canCreate = await permissionService.canCreatePost(userId);
    if (!canCreate) {
      throw new ForbiddenError('No permission to create post');
    }

    // Execute workflow
    const engine = await createWorkflowEngine();
    const command = new CompleteStepCommand(/* ... */);
    const events = await engine.executeCommand(command);

    // Handle impersonation if needed
    if (context.isImpersonating) {
      await this.handleImpersonation(data.stepInstanceId, context);
    }

    // Synchronize roles
    await this.synchronizeRoles(events, userId);

    return { events, success: true };
  }

  private async handleImpersonation(stepInstanceId: number, context: any) {
    impersonationContextStore.storeContext(stepInstanceId, {
      originalUserId: context.originalUserId,
      effectiveUserId: context.effectiveUserId
    });
  }

  private async synchronizeRoles(events: WorkflowEvent[], userId: string) {
    // Role synchronization logic
  }
}
```

**Step 3: Update Route**

```typescript
// routes/postRoutes.ts
import { PostController } from '../controllers/PostController';

const router = Router();
const controller = new PostController();

// ✅ CLEAN: Just routing
router.post('/', AuthMiddleware.authenticate, AdminLevelMiddleware.requireAdmin, auditMiddleware, async (req, res) => controller.createPost(req, res));
```

**Result:**

- Route: 8 lines (was 200+)
- Controller: 25 lines (request handling)
- Service: 50 lines (business logic)
- Testable, reusable, maintainable!

---

## Error Handling

### Controller Error Handling

```typescript
async createUser(req: Request, res: Response): Promise<void> {
    try {
        const result = await this.userService.create(req.body);
        this.handleSuccess(res, result, 'User created', 201);
    } catch (error) {
        // BaseController.handleError automatically:
        // - Captures strictly structured JSON log details
        // - Automatically tracks failed request payload
        // - Returns formatted error response mapping
        this.handleError(error, res, req, 'createUser');
    }
}
```

### Custom Error Status Codes

```typescript
async getUser(req: Request, res: Response): Promise<void> {
    try {
        const user = await this.userService.findById(req.params.id);

        if (!user) {
            // Custom 404 status
            return this.handleError(
                new Error('User not found'),
                res,
                req,
                'getUser',
                404  // Custom status code
            );
        }

        this.handleSuccess(res, user);
    } catch (error) {
        this.handleError(error, res, req, 'getUser');
    }
}
```

### Validation Errors

```typescript
async createUser(req: Request, res: Response): Promise<void> {
    try {
        const validated = createUserSchema.parse(req.body);
        const user = await this.userService.create(validated);
        this.handleSuccess(res, user, 'User created', 201);
    } catch (error) {
        // Zod errors get 400 status
        if (error instanceof z.ZodError) {
            return this.handleError(error, res, req, 'createUser', 400);
        }
        this.handleError(error, res, req, 'createUser');
    }
}
```

---

## HTTP Status Codes

### Standard Codes

| Code | Use Case              | Example                 |
| ---- | --------------------- | ----------------------- |
| 200  | Success (GET, PUT)    | User retrieved, Updated |
| 201  | Created (POST)        | User created            |
| 204  | No Content (DELETE)   | User deleted            |
| 400  | Bad Request           | Invalid input data      |
| 401  | Unauthorized          | Not authenticated       |
| 403  | Forbidden             | No permission           |
| 404  | Not Found             | Resource doesn't exist  |
| 409  | Conflict              | Duplicate resource      |
| 422  | Unprocessable Entity  | Validation failed       |
| 500  | Internal Server Error | Unexpected error        |

### Usage Examples

```typescript
// 200 - Success (default)
this.handleSuccess(res, user);

// 201 - Created
this.handleSuccess(res, user, 'Created', 201);

// 400 - Bad Request
this.handleError(error, res, req, 'operation', 400);

// 404 - Not Found
this.handleError(new Error('Not found'), res, req, 'operation', 404);

// 403 - Forbidden
this.handleError(new ForbiddenError('No permission'), res, req, 'operation', 403);
```

---

## Refactoring Guide

### Identify Routes Needing Refactoring

**Red Flags:**

- Route file > 100 lines
- Multiple try-catch blocks in one route
- Direct database access (Prisma calls)
- Complex business logic (if statements, loops)
- Permission checks in routes

**Check your routes:**

```bash
# Find large route files
wc -l form/src/routes/*.ts | sort -n

# Find routes with Prisma usage
grep -r "PrismaService" form/src/routes/
```

### Refactoring Process

**1. Extract to Controller:**

```typescript
// Before: Route with logic
router.post('/action', async (req, res) => {
    try {
        // 50 lines of logic
    } catch (e) {
        handler.handleException(res, e);
    }
});

// After: Clean route
router.post('/action', (req, res) => controller.performAction(req, res));

// New controller method
async performAction(req: Request, res: Response): Promise<void> {
    try {
        const result = await this.service.performAction(req.body);
        this.handleSuccess(res, result);
    } catch (error) {
        this.handleError(error, res, req, 'performAction');
    }
}
```

**2. Extract to Service:**

```typescript
// Controller stays thin
async performAction(req: Request, res: Response): Promise<void> {
    try {
        const validated = actionSchema.parse(req.body);
        const result = await this.actionService.execute(validated);
        this.handleSuccess(res, result);
    } catch (error) {
        this.handleError(error, res, req, 'performAction');
    }
}

// Service contains business logic
export class ActionService {
    async execute(data: ActionDTO): Promise<Result> {
        // All business logic here
        // Permission checks
        // Database operations
        // Complex transformations
        return result;
    }
}
```

**3. Add Repository (if needed):**

```typescript
// Service calls repository
export class ActionService {
  constructor(private actionRepository: ActionRepository) {}

  async execute(data: ActionDTO): Promise<Result> {
    // Business logic
    const entity = await this.actionRepository.findById(data.id);
    // More logic
    return await this.actionRepository.update(data.id, changes);
  }
}

// Repository handles data access
export class ActionRepository {
  async findById(id: number): Promise<Entity | null> {
    return PrismaService.main.entity.findUnique({ where: { id } });
  }

  async update(id: number, data: Partial<Entity>): Promise<Entity> {
    return PrismaService.main.entity.update({ where: { id }, data });
  }
}
```

---

**Related Files:**

- SKILL.md - Main guide
- [services-and-repositories.md](services-and-repositories.md) - Service layer details
- [complete-examples.md](complete-examples.md) - Full refactoring examples
