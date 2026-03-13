# Logging Integration and Monitoring

Complete guide to error tracking and performance monitoring with Pino, Promtail, Grafana Loki, and Grafana.

## Table of Contents

- [Core Principles](#core-principles)
- [Architecture Pipeline](#architecture-pipeline)
- [Pino Logger Initialization (Redaction & PII Safe)](#pino-logger-initialization-redaction--pii-safe)
- [Error Capture Patterns](#error-capture-patterns)
- [Standard Logging Fields](#standard-logging-fields)
- [Express Middleware Logging](#express-middleware-logging)
- [Cron Job Monitoring](#cron-job-monitoring)
- [Common Mistakes](#common-mistakes)

---

## Core Principles

**MANDATORY**: All tracking and error logs MUST be captured using the centralized `Pino` logger instance.

**ALL LOGS MUST BE STRICT JSON** - No plain-text unstructured logging is allowed. We use Pino to ensure logs flow predictably to our Loki aggregators.

---

## Architecture Pipeline

Backend services log output goes sequentially through the following stack:

```
Node App (Pino)
       ↓
     stdout
       ↓
    Promtail
       ↓
  Grafana Loki
       ↓
    Grafana
```

---

## Pino Logger Initialization (Redaction & PII Safe)

### `logger.ts` Pattern

**Location:** `src/utils/logger.ts` (Imported anywhere logging is needed)

**Template for Microservices:**

```typescript
import pino from 'pino';

// Strictly configured for fast, clean JSON logs to stdout
export const logger = pino({
    level: process.env.LOG_LEVEL || 'info',

    // Essential for tracking correct time inside our pipeline
    timestamp: pino.stdTimeFunctions.isoTime,

    formatters: {
        level: (label) => {
            return { level: label }; 
        },
        bindings: (bindings) => {
            // Keep the binding clean, optionally output hostname/pid if strict tracing needs it.
            // By default, we keep top-level JSON fields clean as requested: service name
            return { 
                service: 'reservation-api' // Configure exactly to your service
            };
        }
    },

    redact: {
        paths: [
            '*.password',
            '*.accessToken',
            '*.creditCard',
            '*.주민번호',
            '*.refreshToken',
            // Deeply nested fallback matches
            '*.*.password',
            '*.*.accessToken',
            '*.*.creditCard',
            '*.*.주민번호',
            '*.*.refreshToken'
        ],
        censor: '[REDACTED]',
    }
});
```

**Critical Points:**
- `redact`: Automatically scrubs Personal Identifiable Information (PII) like passwords and resident registration numbers.
- `timestamp`: Forces timestamps accurately mapping Loki indexing.
- Outputs clean lines to `stdout` ensuring Promtail has zero formatting issues capturing the container streams.

---

## Standard Logging Fields

When logging requests or service details, default to outputting standard field schemas:

```json
{
  "timestamp": "2026-03-12T12:00:00Z",
  "level": "info",
  "service": "reservation-api",
  "method": "POST",
  "path": "/reservations",
  "status": 200,
  "duration": 85,
  "traceId": "abc123",
  "userId": 42
}
```

*Note: `query`, `params`, and `body` MUST ONLY be logged on failure status codes (e.g., 4xx and 5xx) to reduce footprint and improve data hygiene, relying on the `redact` logic to filter any PII matching the config.*

---

## Error Capture Patterns

### 1. BaseController Pattern

```typescript
// Inside BaseController
protected handleError(error: unknown, res: Response, req: Request, context: string, statusCode = 500): void {
    const traceId = res.locals?.traceId || req.id;
    
    // Build standard failure logging payload
    logger.error({
        method: req.method,
        path: req.originalUrl,
        status: statusCode,
        duration: Date.now() - (res.locals.startTime || Date.now()), // Calculate length
        traceId: traceId,
        userId: res.locals?.claims?.userId,
        // ONLY embed request state on failures:
        query: req.query,
        params: req.params,
        body: req.body,
        
        // Custom error tracking data
        operation: context,
        error_details: {
            message: error instanceof Error ? error.message : 'Unknown Error',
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
            traceId: traceId,
        },
    });
}
```

### 2. Service Layer Error Handling

```typescript
import { logger } from '../utils/logger';

try {
    await someOperation();
} catch (error) {
    logger.error({
        operation: 'someOperation',
        userId: currentUser.id,
        entityId: 123,
        error_details: {
            message: error.message,
            stack: error.stack
        }
    }, 'Failed executing someOperation');
    
    throw error;
}
```

---

## Express Middleware Logging

To track request lifecycles without Sentry, we combine our `errorBoundary` and a request intercept logger:

```typescript
import { Request, Response, NextFunction } from 'express';
import { logger } from '../utils/logger';
import { v4 as uuidv4 } from 'uuid';

export function requestLogger(req: Request, res: Response, next: NextFunction) {
    req.id = req.headers['x-request-id'] || uuidv4();
    res.locals.traceId = req.id;
    res.locals.startTime = Date.now();

    res.on('finish', () => {
        const duration = Date.now() - res.locals.startTime;
        const statusCode = res.statusCode;

        // Base context for all requests
        const logData: any = {
            method: req.method,
            path: req.originalUrl,
            status: statusCode,
            duration: duration,
            traceId: req.id,
            userId: res.locals?.effectiveUserId,
        };

        // Attach inputs ONLY on error boundaries (400-599)
        if (statusCode >= 400) {
            logData.query = req.query;
            logData.params = req.params;
            logData.body = req.body;
            
            logger.error(logData, `Request failed: ${req.method} ${req.originalUrl}`);
        } else {
            logger.info(logData, `Request succeeded: ${req.method} ${req.originalUrl}`);
        }
    });

    next();
}
```

---

## Cron Job Monitoring

### Mandatory Pattern

```typescript
#!/usr/bin/env node
import { logger } from '../utils/logger';
import { v4 as uuidv4 } from 'uuid';

async function main() {
    const traceId = uuidv4();
    const startTime = Date.now();

    logger.info({
        operation: 'cron.start',
        cronJob: 'job-name',
        traceId: traceId
    }, 'Starting CRON Job: job-name');

    try {
        // Cron job logic here
        
        logger.info({
            operation: 'cron.complete',
            cronJob: 'job-name',
            traceId: traceId,
            duration: Date.now() - startTime
        }, 'Completed CRON Job: job-name');
        
    } catch (error) {
        logger.error({
            operation: 'cron.failed',
            cronJob: 'job-name',
            traceId: traceId,
            duration: Date.now() - startTime,
            error_details: {
                message: error.message,
                stack: error.stack
            }
        }, '[Cron] Fatal Execution Error');
        
        process.exit(1);
    }
}

main().then(() => {
    process.exit(0);
});
```

---

## Common Mistakes

```typescript
// ❌ Swallowing errors
try {
    await riskyOperation();
} catch (error) {
    // Silent failure
}

// ❌ Generic console.log instead of Pino
console.log('User created'); // NOT ALLOWED, BREAKS JSON LOKI PROS

// ✅ Proper async handling and structured logging
async function good() {
    try {
        const data = await fetchData();
        processResult(data);
    } catch (error) {
        logger.error({ err: error, operation: 'fetchData' });
        throw error;
    }
}
```

---

**Related Files:**
- SKILL.md
- [routing-and-controllers.md](routing-and-controllers.md)
- [async-and-errors.md](async-and-errors.md)
