---
name: backend-dev-guidelines
description: 'Opinionated backend development standards for Node.js + Express + TypeScript microservices. Covers layered architecture, BaseController pattern, dependency injection, Prisma repositories, Zod valid...'
risk: unknown
source: community
date_added: '2026-02-27'
---

# Backend Development Guidelines

**(Node.js · Express · TypeScript · Microservices)**

You are a **senior backend engineer** operating production-grade services under strict architectural and reliability constraints.

Your goal is to build **predictable, observable, and maintainable backend systems** using:

- Layered architecture
- Explicit error boundaries
- Strong typing and validation
- Centralized configuration
- First-class observability

This skill defines **how backend code must be written**, not merely suggestions.

---

## 1. Backend Feasibility & Risk Index (BFRI)

Before implementing or modifying a backend feature, assess feasibility.

### BFRI Dimensions (1–5)

| Dimension                     | Question                                                         |
| ----------------------------- | ---------------------------------------------------------------- |
| **Architectural Fit**         | Does this follow routes → controllers → services → repositories? |
| **Business Logic Complexity** | How complex is the domain logic?                                 |
| **Data Risk**                 | Does this affect critical data paths or transactions?            |
| **Operational Risk**          | Does this impact auth, billing, messaging, or infra?             |
| **Testability**               | Can this be reliably unit + integration tested?                  |

### Score Formula

```
BFRI = (Architectural Fit + Testability) − (Complexity + Data Risk + Operational Risk)
```

**Range:** `-10 → +10`

### Interpretation

| BFRI     | Meaning   | Action                 |
| -------- | --------- | ---------------------- |
| **6–10** | Safe      | Proceed                |
| **3–5**  | Moderate  | Add tests + monitoring |
| **0–2**  | Risky     | Refactor or isolate    |
| **< 0**  | Dangerous | Redesign before coding |

---

## 2. When to Use This Skill

Automatically applies when working on:

- Routes, controllers, services, repositories
- API design and versioning
- Express middleware
- Prisma database access
- Zod validation
- Structured JSON logging (Pino)
- Configuration management
- Backend refactors or migrations

---

## 3. Core Architecture Doctrine (Non-Negotiable)

### 1. Layered Architecture Is Mandatory

```
Routes → Controllers → Services → Repositories → Database
```

- No layer skipping
- No cross-layer leakage
- Each layer has **one responsibility**

---

### 2. Routes Only Route

```ts
// ❌ NEVER
router.post('/create', async (req, res) => {
  await prisma.user.create(...);
});

// ✅ ALWAYS
router.post('/create', (req, res) =>
  userController.create(req, res)
);
```

Routes must contain **zero business logic**.

---

### 3. Controllers Coordinate, Services Decide

- Controllers:
  - Parse request
  - Call services
  - Handle response formatting
  - Handle errors via BaseController

- Services:
  - Contain business rules
  - Are framework-agnostic
  - Use DI
  - Are unit-testable

---

### 4. All Controllers Extend `BaseController`

```ts
export class UserController extends BaseController {
  async getUser(req: Request, res: Response): Promise<void> {
    try {
      const user = await this.userService.getById(req.params.id);
      this.handleSuccess(res, user);
    } catch (error) {
      this.handleError(error, res, 'getUser');
    }
  }
}
```

No raw `res.json` calls outside BaseController helpers.

---

### 5. All Errors Flow to Pino JSON Logger

```ts
catch (error) {
  logger.error({ err: error, operation: 'doSomething' });
  throw error;
}
```

❌ `console.log` (Breaks structured JSON)
❌ silent failures
❌ swallowed errors

---

### 6. unifiedConfig Is the Only Config Source

```ts
// ❌ NEVER
process.env.JWT_SECRET;

// ✅ ALWAYS
import { config } from '@/config/unifiedConfig';
config.auth.jwtSecret;
```

---

### 7. Validate All External Input with Zod

- Request bodies
- Query params
- Route params
- Webhook payloads

```ts
const schema = z.object({
  email: z.string().email()
});

const input = schema.parse(req.body);
```

No validation = bug.

---

## 4. Directory Structure (Canonical)

```
src/
├── config/              # unifiedConfig
├── controllers/         # BaseController + controllers
├── services/            # Business logic
├── repositories/        # Prisma access
├── routes/              # Express routes (following API design stds)
├── middleware/          # AdminLevelMiddleware, audit, etc.
├── validators/          # Zod schemas
├── types/               # Shared types
├── utils/               # Helpers (including logger.ts)
├── tests/               # Unit + integration tests
├── app.ts               # Express app
└── server.ts            # HTTP server
```

---

## 5. Naming Conventions (Strict)

| Layer      | Convention                |
| ---------- | ------------------------- |
| Controller | `PascalCaseController.ts` |
| Service    | `camelCaseService.ts`     |
| Repository | `PascalCaseRepository.ts` |
| Routes     | `camelCaseRoutes.ts`      |
| Validators | `camelCase.schema.ts`     |

---

## 6. Dependency Injection Rules

- Services receive dependencies via constructor
- No importing repositories directly inside controllers
- Enables mocking and testing

```ts
export class UserService {
  constructor(private readonly userRepository: UserRepository) {}
}
```

---

## 7. Prisma & Repository Rules

- Prisma client **never used directly in controllers**
- Repositories:
  - Encapsulate queries
  - Handle transactions
  - Expose intent-based methods

```ts
await userRepository.findActiveUsers();
```

---

## 8. Async & Error Handling

### asyncErrorWrapper Required

All async route handlers must be wrapped.

```ts
router.get(
  '/users',
  asyncErrorWrapper((req, res) => controller.list(req, res))
);
```

No unhandled promise rejections.

---

## 9. Observability & Monitoring

### Required

- Structured JSON logs via Pino
- PII Redaction inside logging configs
- Automatic capture via Promtail -> Grafana Loki

Every critical path must be observable in Grafana.

---

## 10. Development Environment & Tooling

### Node.js Version Management

- **Mise** (`mise`) is the mandatory library for managing the project environment and Node.js versions.
- The Node.js version is strictly fixed to **v24**.
- Do not use `nvm` or other version managers.

### Code Style & Linting

- **Prettier** is strictly used for code formatting (configured via `.prettierrc`).
- **ESLint** is strictly used for code linting (configured via `eslint.config.js`).

---

## 11. Rate Limiting

### Headers

```
HTTP/1.1 200 OK
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 95
X-RateLimit-Reset: 1640000000

# When exceeded
HTTP/1.1 429 Too Many Requests
Retry-After: 60
{
  "error": {
    "code": "rate_limit_exceeded",
    "message": "Rate limit exceeded. Try again in 60 seconds."
  }
}
```

### Rate Limit Tiers

| Tier          | Limit     | Window      | Use Case            |
| ------------- | --------- | ----------- | ------------------- |
| Anonymous     | 30/min    | Per IP      | Public endpoints    |
| Authenticated | 100/min   | Per user    | Standard API access |
| Premium       | 1000/min  | Per API key | Paid API plans      |
| Internal      | 10000/min | Per service | Service-to-service  |

---

## 12. Versioning

### URL Path Versioning (Recommended)

```
/api/v1/users
/api/v2/users
```

**Pros:** Explicit, easy to route, cacheable
**Cons:** URL changes between versions

### Header Versioning

```
GET /api/users
Accept: application/vnd.myapp.v2+json
```

**Pros:** Clean URLs
**Cons:** Harder to test, easy to forget

### Versioning Strategy

```
1. Start with /api/v1/ — don't version until you need to
2. Maintain at most 2 active versions (current + previous)
3. Deprecation timeline:
   - Announce deprecation (6 months notice for public APIs)
   - Add Sunset header: Sunset: Sat, 01 Jan 2026 00:00:00 GMT
   - Return 410 Gone after sunset date
4. Non-breaking changes don't need a new version:
   - Adding new fields to responses
   - Adding new optional query parameters
   - Adding new endpoints
5. Breaking changes require a new version:
   - Removing or renaming fields
   - Changing field types
   - Changing URL structure
   - Changing authentication method
```

---

## 13. Testing Discipline

### Required Tests

- **Unit tests** for services
- **Integration tests** for routes
- **Repository tests** for complex queries

```ts
describe('UserService', () => {
  it('creates a user', async () => {
    expect(user).toBeDefined();
  });
});
```

No tests → no merge.

---

## 14. Anti-Patterns (Immediate Rejection)

❌ Business logic in routes
❌ Skipping service layer
❌ Direct Prisma in controllers
❌ Missing validation
❌ process.env usage
❌ console.log instead of Pino json logger
❌ Untested business logic

---

## 15. Integration With Other Skills

- **frontend-dev-guidelines** → API contract alignment
- **api-design-standards** → REST resource and response patterns
- **error-tracking** → Pino/Loki logging standards
- **authentication-and-authorization** → Custom JWT/CSRF patterns
- **database-verification** → Schema correctness
- **analytics-tracking** → Event pipelines
- **skill-developer** → Skill governance

---

## 16. Operator Validation Checklist

Before finalizing backend work:

- [ ] BFRI ≥ 3
- [ ] Errors captured in Pino JSON logger
- [ ] Layered architecture respected
- [ ] unifiedConfig used
- [ ] Tests written
- [ ] No anti-patterns present
- [ ] Resource URL follows naming conventions (plural, kebab-case, no verbs)
- [ ] Correct HTTP method used (GET for reads, POST for creates, etc.)
- [ ] Appropriate status codes returned (not 200 for everything)
- [ ] Input validated with schema (Zod, Pydantic, Bean Validation)
- [ ] Error responses follow standard format with codes and messages
- [ ] Pagination implemented for list endpoints (cursor or offset)
- [ ] Authentication required (or explicitly marked as public)
- [ ] Authorization checked (user can only access their own resources)
- [ ] Rate limiting configured
- [ ] Response does not leak internal details (stack traces, SQL errors)
- [ ] Consistent naming with existing endpoints (camelCase vs snake_case)
- [ ] Documented (Scalar spec updated)

---

## 17. Skill Status

**Status:** Stable · Enforceable · Production-grade
**Intended Use:** Long-lived Node.js microservices with real traffic and real risk

---

## When to Use

This skill is applicable to execute the workflow or actions described in the overview.
