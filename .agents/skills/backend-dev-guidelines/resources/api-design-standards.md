# API Design Standards

Conventions and best practices for designing consistent, developer-friendly REST APIs that align with the layered architecture stack.

## Resource Design

### URL Structure

```
# Resources are nouns, plural, lowercase, kebab-case
GET    /api/v1/users
GET    /api/v1/users/:id
POST   /api/v1/users
PUT    /api/v1/users/:id
PATCH  /api/v1/users/:id
DELETE /api/v1/users/:id

# Sub-resources for relationships
GET    /api/v1/users/:id/orders
POST   /api/v1/users/:id/orders

# Actions that don't map to CRUD (use verbs sparingly)
POST   /api/v1/orders/:id/cancel
POST   /api/v1/auth/login
POST   /api/v1/auth/refresh
```

### Naming Rules

```
# GOOD
/api/v1/team-members          # kebab-case for multi-word resources
/api/v1/orders?status=active  # query params for filtering
/api/v1/users/123/orders      # nested resources for ownership

# BAD
/api/v1/getUsers              # verb in URL
/api/v1/user                  # singular (use plural)
/api/v1/team_members          # snake_case in URLs
/api/v1/users/123/getOrders   # verb in nested resource
```

---

## HTTP Methods and Status Codes

### Method Semantics

| Method | Idempotent | Safe | Use For                           |
| ------ | ---------- | ---- | --------------------------------- |
| GET    | Yes        | Yes  | Retrieve resources                |
| POST   | No         | No   | Create resources, trigger actions |
| PUT    | Yes        | No   | Full replacement of a resource    |
| PATCH  | No\*       | No   | Partial update of a resource      |
| DELETE | Yes        | No   | Remove a resource                 |

\*PATCH can be made idempotent with proper implementation

### Status Code Reference

```
# Success
200 OK                    — GET, PUT, PATCH (with response body)
201 Created               — POST (include Location header)
204 No Content            — DELETE, PUT (no response body)

# Client Errors
400 Bad Request           — Validation failure, malformed JSON
401 Unauthorized          — Missing or invalid authentication
403 Forbidden             — Authenticated but not authorized
404 Not Found             — Resource doesn't exist
409 Conflict              — Duplicate entry, state conflict
422 Unprocessable Entity  — Semantically invalid (valid JSON, bad data)
429 Too Many Requests     — Rate limit exceeded

# Server Errors
500 Internal Server Error — Unexpected failure (never expose details)
502 Bad Gateway           — Upstream service failed
503 Service Unavailable   — Temporary overload, include Retry-After
```

---

## Response Format

### Success Response (single item)

```json
{
  "success": true,
  "status": 200,
  "data": {
    "hotel": {
      "id": "1",
      "name": "first hotel",
      "address": "seoul yongsan-gu"
    }
  }
}
```

### Success Response (list)

```json
{
  "success": true,
  "status": 200,
  "data": {
    "hotels": [
      { "id": "1", "name": "first hotel" },
      { "id": "2", "name": "second hotel" }
    ]
  }
}
```

### Collection Response (with Pagination)

```json
{
  "success": true,
  "status": 200,
  "data": {
    "hotels": [
      { "id": "1", "name": "first hotel" },
      { "id": "2", "name": "second hotel" }
    ]
  },
  "meta": {
    "page": 1,
    "take": 10,
    "itemCount": 2,
    "pageCount": 1,
    "hasPreviousPage": false,
    "hasNextPage": false
  }
}
```

### Error Response

```json
{
  "success": false,
  "status": 400,
  "error": {
    "code": "validation_error",
    "message": "Request validation failed",
    "timestamp": "2025-01-15T10:30:00Z",
    "traceId": "123e4567-e89b-12d3-a456-426614174000",
    "details": [
      {
        "field": "email",
        "message": "Must be a valid email address",
        "code": "invalid_format",
        "stack": ""
      },
      {
        "field": "age",
        "message": "Must be between 0 and 150",
        "code": "out_of_range",
        "stack": ""
      }
    ]
  }
}
```

### Response Envelope Variants

```typescript
// Envelope with data wrapper (recommended for public APIs)
// Extensively utilized by BaseController implementations
interface ApiResponse<T> {
  success: boolean;
  status: number;
  message?: string;
  data?: T;
  meta?: PaginationMeta;
}

interface PaginationMeta {
  page: number;
  take: number;
  itemCount: number;
  pageCount: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
}

interface ApiError {
  success: false;
  status: number;
  error: {
    code: string;
    message: string;
    details?: FieldError[];
  };
}
```

---

## Pagination

### Offset-Based (Simple)

```
GET /api/v1/users?page=2&take=20

# Implementation
SELECT * FROM users
ORDER BY created_at DESC
LIMIT 20 OFFSET 20;
```

**Pros:** Easy to implement, supports "jump to page N"
**Cons:** Slow on large offsets (OFFSET 100000), inconsistent with concurrent inserts

### Cursor-Based (Performance)

```json
{
  "data": [...],
  "meta": {
    "has_next": true,
    "next_cursor": "eyJpZCI6MTQzfQ"
  }
}
```

**Pros:** Consistent performance regardless of position, stable with concurrent inserts
**Cons:** Cannot jump to arbitrary page, cursor is opaque

### When to Use Which

| Use Case                                | Pagination Type                         |
| --------------------------------------- | --------------------------------------- |
| Admin dashboards, small datasets (<10K) | Offset                                  |
| Infinite scroll, feeds, large datasets  | Cursor                                  |
| Public APIs                             | Cursor (default) with offset (optional) |
| Search results                          | Offset (users expect page numbers)      |

---

## Filtering, Sorting, and Search

### Filtering

```
# Simple equality
GET /api/v1/orders?status=active&customer_id=abc-123

# Comparison operators (use bracket notation)
GET /api/v1/products?price[gte]=10&price[lte]=100
GET /api/v1/orders?created_at[after]=2025-01-01

# Multiple values (comma-separated)
GET /api/v1/products?category=electronics,clothing

# Nested fields (dot notation)
GET /api/v1/orders?customer.country=US
```

### Sorting

```
# Single field (prefix - for descending)
GET /api/v1/products?sort=-created_at

# Multiple fields (comma-separated)
GET /api/v1/products?sort=-featured,price,-created_at
```

### Full-Text Search

```
# Search query parameter
GET /api/v1/products?search=wireless_headphones

# Field-specific search
GET /api/v1/users?email=alice
```

### Sparse Fieldsets

```
# Return only specified fields (reduces payload)
GET /api/v1/users?fields=id,name,email
GET /api/v1/orders?fields=id,total,status&include=customer.name
```

---

## Rate Limiting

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

## Versioning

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

## Authentication and Authorization Implementation

For implementation details regarding how to handle `accessToken`, `refreshToken`, and `CSRFToken` verification patterns, refer to:

- [authentication-and-authorization.md](authentication-and-authorization.md)
- [middleware-guide.md](middleware-guide.md)

---

**Related Files:**

- SKILL.md
- [architecture-overview.md](architecture-overview.md)
