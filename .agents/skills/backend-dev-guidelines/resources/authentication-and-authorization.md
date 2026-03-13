# Authentication and Authorization Guidelines

Standardized authentication system using custom JWTs and Double Submit Cookie CSRF protection.

## Core Concepts

### 1. Token Types

We use three distinct JWT-based tokens for administration and API access:

| Token | Storage | Utility | Security |
| :--- | :--- | :--- | :--- |
| **Access Token** | Cookie (`accessToken`) | Short-lived (10m) credential for API authorization. | `httpOnly: true`, `secure: true` |
| **Refresh Token** | Cookie (`refreshToken`) | Long-lived (7d or 365d) token used to rotation credentials. | `httpOnly: true`, `secure: true` |
| **CSRF Token** | Cookie (`CSRFToken`) | Security token used to prevent cross-site request forgery. | `httpOnly: false`, `secure: true` |

### 2. Double Submit Cookie Pattern

To prevent CSRF attacks on state-changing requests (POST, PUT, DELETE, PATCH):

1. **Server-Side**: Issues a signed `CSRF Token` via cookie. This cookie is readable by JavaScript (`httpOnly: false`).
2. **Client-Side**: Frontend reads the cookie and sends the value in the `X-CSRF-Token` header.
3. **Middleware Verification**: The `AdminLevelMiddleware` compares the header value against the cookie value and verifies the JWT signature.

---

## Token Payload Structure

Tokens should contain minimal identifiable information (Claims).

```json
{
  "id": "1",           // User primary key
  "loginId": "admin",  // Login identifier
  "createdAt": "...",  // Issued timestamp
  "iat": 123456789,    // JWT standard claim
  "exp": 123456789     // Expiration timestamp
}
```

---

## Authentication Lifecycle

### 1. Initial Login
- Validate user credentials against the local database.
- Issue all three tokens (Access, Refresh, CSRF) as cookies.
- Set `autoLogin` based on user preference to determine Refresh/CSRF TTL (365 days vs 7 days).

### 2. Silent Refresh Mechanism
Verification logic in `AuthMiddleware`:
1. Check `accessToken`.
2. If `accessToken` is expired but `refreshToken` is valid:
   - Issue a new set of all three tokens.
   - Update response cookies immediately.
   - Proceed with the request transparently to the user.
3. If both are invalid/missing, return `401 Unauthorized`.

---

## Auth Middleware Usage

### 1. `AuthMiddleware` (Authentication & Caching)
Responsible for verifying the presence and validity of tokens, as well as CSRF tokens for state-changing requests.
- **Verification:** Completes Double Submit Cookie validation and JWT signature verification.
- **Caching:** Once the `accessToken` is validated, it uses the token (or user ID) as a cache key to retrieve user information from a fast caching layer (e.g., Redis) rather than hitting the primary database. This significantly reduces server load.
- **Context Injection:** Attaches the user object to `res.locals.user`.

### 2. `AdminLevelMiddleware` (Authorization)
Operates strictly *after* `AuthMiddleware`.
- **Role Check:** Verifies that the authenticated user in `res.locals.user` possesses the necessary administrative privileges.
- **Rejection:** Returns `403 Forbidden` if the user is authenticated but lacks admin rights.

---

## Environmental Dependencies

Ensure the following are configured in `unifiedConfig`:
- `ACCESS_TOKEN_SECRET`
- `REFRESH_TOKEN_SECRET`
- `CSRF_TOKEN_SECRET`
- `COOKIE_DOMAIN`

---

**Related Files:**
- SKILL.md
- [middleware-guide.md](middleware-guide.md)
- [architecture-overview.md](architecture-overview.md)
