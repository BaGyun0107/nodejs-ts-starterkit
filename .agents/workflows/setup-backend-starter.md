---
description: Build Node.js + Express + Prisma starter kit following backend constraints
---
This workflow initializes a strict layered architecture Node.js application based on the `backend-dev-guidelines` and `zod-validation-expert` skills.

1. **Initialize Project & TypeScript**
   - Check if `package.json` exists in the target directory. If not, run `npm init -y`.
   - Create a strict `tsconfig.json` configuration suitable for Node 24.
// turbo
2. **Install Core Dependencies**
   - Run `npm install express cors helmet express-rate-limit cookie-parser pino pino-http zod jsonwebtoken @prisma/client @scalar/express-api-reference`
   - Run `npm install -D typescript @types/node @types/express @types/cors @types/cookie-parser @types/jsonwebtoken prisma tsx husky lint-staged`
// turbo
3. **Initialize Prisma and Husky**
   - Run `npx prisma init` to set up the boilerplate Prisma schema.
   - Run `npx husky init` to set up git hooks.
   - Configure `lint-staged` in `package.json` to run Prettier and ESLint on staged files.
// turbo-all
4. **Create Canonical Directory Structure**
   - Create the standard directories inside `src/`: 
     `src/config`, `src/controllers`, `src/services`, `src/repositories`, `src/routes`, `src/middleware`, `src/validators`, `src/types`, `src/utils`.
5. **Implement Core Boilerplate Files**
   - **`src/utils/logger.ts`**: Set up a Pino logger with PII redaction (masking passwords, tokens, etc.), configured to output JSON to stdout.
   - **`src/config/unifiedConfig.ts`**: Implement a central configuration object powered by Zod validation, replacing direct `process.env` usage.
   - **`src/middleware/errorBoundary.ts`**: Create a global error boundary that logs errors via Pino and returns standard JSON responses.
   - **`src/controllers/BaseController.ts`**: Implement the standard `BaseController` containing `handleSuccess` and `handleError` methods.
6. **Implement Express App & Server**
   - **`src/app.ts`**: Initialize the Express app. Integrate `helmet()`, `cors()`, `express-rate-limit`, `cookie-parser`, and `pino-http`. Integrate `@scalar/express-api-reference` at `/docs`. Register the `errorBoundary` as the final middleware.
   - **`src/server.ts`**: The entry point file that starts the Express server.
7. **Finalize Package Scripts**
   - Update `package.json` to include scripts:
     - `"dev": "tsx watch src/server.ts"`
     - `"build": "tsc"`
     - `"start": "node dist/server.js"`
8. **Verify Compliance**
   - Ensure the structure and code precisely adhere to the constraints defined in `backend-dev-guidelines` (Layered Architecture) and `zod-validation-expert` (Zod schemas for env and DTOs).
