# nodejs-ts-starterkit (Backend)

이 프로젝트는 `backend-dev-guidelines`를 기반으로 설계된 견고하고 확장 가능한 Node.js (Express) API 서버입니다.
명확한 레이어드 아키텍처, 강력한 보안 기본기능, 일관된 예외 처리 및 로깅 시스템을 기본 탑재하고 있습니다.

## 🚀 테크 스택 및 버전 (Core Stack)

이 프로젝트는 `.mise.toml`을 통해 Node.js 환경이 **v24** 로 고정되어 관리됩니다.

- **Runtime:** Node.js v24 (`mise`를 통한 버전 관리)
- **Framework:** Express.js v5.2
- **Language:** TypeScript v5.9
- **Database ORM:** Prisma v7.5 (기본 드라이버: MySQL)
- **Validation:** Zod v4.3
- **Authentication:** JWT (JsonWebToken v9.0) + Bcrypt v6.0
- **Logging:** Pino v10 & Pino-http v11
- **Testing:** Jest v30 + Supertest v7
- **Documentation:** Scalar OpenAPI (`@scalar/express-api-reference`)

## 🧱 아키텍처 (Architecture)

프로젝트는 명확한 관심사 분리(SoC)를 위해 **Strict Layered Architecture**를 지향합니다.

```text
src/
 ┣ config/       # Zod를 활용한 통합 환경 변수 유효성 검사 및 설정 (unifiedConfig.ts)
 ┣ controllers/  # 라우터의 요청을 받아 비즈니스 로직(Service)으로 연결하고 응답(BaseController 상속)
 ┣ middleware/   # 인증(Auth), 로깅(Logger), 글로벌 에러 핸들러, 보안 장치(RateLimit 등)
 ┣ routes/       # 엔드포인트 라우팅 (비즈니스 로직 포함 금지)
 ┣ services/     # 핵심 비즈니스 로직 및 트랜잭션 처리
 ┣ repositories/ # Prisma DB 접근 계층 (직접적인 DB 쿼리는 여기서만 수행)
 ┣ types/        # 글로벌 타입 정의 (api.ts 등)
 ┗ utils/        # Axios(httpClient), Token 발급, Logger, Bcrypt 등 공통 유틸리티
```

- **BaseController 패턴**: `BaseController` 상속을 통해 `handleSuccess()`, `handleError()`, `validateRequest()` 메서드를 사용하여 일관된 형태의 API 응답 포맷(Response Envelope)을 제공합니다.

## 🔐 보안 및 인증 (Security & Auth)

- **보안 미들웨어 연동**: `Helmet` (HTTP 헤더 보호), `CORS`, `express-rate-limit` (요청 제한), `express-slow-down` (DDoS 방어를 위한 점진적 지연)을 전역으로 채택.
- **Double Submit Cookie JWT**:
  - `Access Token` (10분, HttpOnly)
  - `Refresh Token` (7일/365일, 절대 만료일 유지, HttpOnly)
  - `CSRF Token` (Javascript 접근 허용)
  - 상태 변경이 일어나는 메서드(POST, PUT, DELETE 등) 호출 시 쿠키의 CSRF 토큰과 HTTP 헤더(`x-csrf-token`)의 값을 비교하여 사이트 간 요청 위조 공격을 방어합니다.
- **Silent Refresh**: 미들웨어 단에서 Access Token 만료 및 올바른 Refresh Token이 확인될 경우 사용자 개입 없이 부드럽게 새 토큰 3종 세트를 재발행하고 쿠키 수명을 동기화합니다.
- **S2S (Server-to-Server) 인증**: `requireApiKey.ts` 미들웨어를 통해 내부/서드파티 간 프라이빗 API 통신을 제어합니다.

## 🛠️ 개발 가이드 및 스크립트 (Commands)

로컬 개발 환경 설정은 `.env.example` 파일을 복사하여 `.env` 파일을 생성한 뒤 시작합니다.

1. **의존성 설치**
   ```bash
   npm install
   ```
2. **개발 서버 실행 (Watch Mode)**: 변경 사항을 실시간 감지하여 재시작 (`tsx` 사용)
   ```bash
   npm run dev
   ```
3. **프로덕션 빌드**: TS 컴파일 및 `tsc-alias`를 통한 경로 별칭(`@/`) 변환 처리
   ```bash
   npm run build
   ```
4. **프로덕션 실행**: 빌드된 산출물 실행
   ```bash
   npm run start
   ```
5. **테스트 실행**: Jest 유닛 테스트 구동
   ```bash
   npm run test
   ```

## ⚙️ 통합 에러 핸들링 및 로깅

- `app.ts`에 선언된 **Global Error Handler**는 모든 비정상 예측 밖의 오류를 Catch하여 `BaseController.handleError` 수준의 구조화된 에러를 방출합니다.
- **Pino Logger**: pino-http와 결합하여 모든 요청의 타임스탬프, 클라이언트 IP, 응답 소요 시간(`duration`), 그리고 부여된 고유 식별자(`traceId`)를 JSON 포맷으로 고속 추적합니다 (개인정보(PII) Redact 처리 포함).
- **경로 별칭**: 소스코드 전체에서 상대 경로(`../../`) 지옥을 방지하기 위해 `@/` Prefix를 일관되게 적용했습니다 (`tsc-alias` 처리).
