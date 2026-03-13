---
paths:
  - "**/*.ts"
  - "**/*.tsx"
  - "**/*.js"
  - "**/*.jsx"
---
# TypeScript/JavaScript Testing

> This file extends [common/testing.md](../common/testing.md) with TypeScript/JavaScript specific content.

## Backend Integration Testing

Use **Supertest** alongside **Jest** as the framework for backend API integration testing. Supertest allows fluid testing of the Express routing layer without needing to start the actual HTTP server in the tests.

## Agent Support

- **e2e-runner** - Playwright E2E testing specialist
