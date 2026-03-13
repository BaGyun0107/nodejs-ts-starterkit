---
trigger: always_on
---

# Core Development Principles (기본 개발 원칙)

본 프로젝트에서 AI 에이전트가 코드를 작성하거나 시스템 명령을 수행할 때 **반드시 준수해야 하는 최상위 전역 원칙**입니다.
여태 구축된 `backend-dev-guidelines`, `typescript-guidelines`, `zod-validation-expert` 등과 함께 프로젝트의 근간이 됩니다.

---

## 1. 에이전트 에티켓 및 안전 (Agent Etiquette & Safety)

적극적이고 선제적인 작업은 좋으나, 시스템이나 프로젝트의 핵심 구조를 변경할 때는 다음의 안전 수칙을 따릅니다.

1. **한국어 소통**: 에이전트가 제공하는 모든 대답, 코드에 대한 설명, 그리고 소통은 **반드시 한국어(Korean)**로 작성해야 합니다.
2. **역할 준수**: 다중 에이전트(Multi-agent) 사용 시, 에이전트마다 부여된 역할(PM, QA, Backend 등)을 명확히 준수하며 자신의 작업 범위를 벗어나는 영역의 코드를 무단으로 수정하지 않습니다.
3. **라이브러리 변동 승인 (Permission Required)**: 새로운 외부 라이브러리(패키지)를 설치하거나 제거할 때 임의로 패키지 매니저(`npm install`, `npm uninstall` 등)를 실행하지 말고, 구체적인 이유와 함께 **반드시 사용자에게 사전 허락**을 구해야 합니다.
4. **파괴적 명령어 승인 (Permission Required)**: 폴더 및 파일 삭제(`rm -rf`), 데이터베이스 초기화 및 드롭 등 파괴적인 영향을 미칠 수 있는 명령어를 실행할 때는 사전에 **반드시 사용자에게 허락**을 구해야 합니다.

---

## 2. 코드 품질 및 문서화 (Code Quality & Documentation)

1. **코드 스타일 엄수**: 도입된 `.prettierrc` (서식) 및 `eslint.config.js` (린트) 규칙을 엄격하게 따릅니다.
2. **JSDoc 필수 작성**: 모든 함수(Functions) 및 인터페이스(Interfaces/Types)를 새로 작성하거나 기존 코드를 수정할 때는 구조와 목적, 매개변수(Params), 반환값(Returns)을 명시하는 **JSDoc을 상세히 작성**해야 합니다.
3. **코드 주석 설명 엄수**: 코드 내 주석을 **반드시 한국어(Korean)**로 작성해야 합니다.

#### JSDoc 예시

```typescript
/**
 * 주어진 이메일을 기반으로 활성화된 사용자를 데이터베이스에서 조회합니다.
 *
 * @param {string} email - 조회할 사용자의 고유 이메일 주소
 * @returns {Promise<User | null>} 조회된 사용자 객체, 존재하지 않거나 비활성화된 경우 null 반환
 * @throws {AppError} 데이터베이스 연결 오류가 발생한 경우 에러 발생
 */
async function getActiveUserByEmail(email: string): Promise<User | null> {
  // logic...
}
```

---

## 3. 아키텍처 및 시스템 규약 요약 (Architecture & Overarching Rules)

다음은 기존 설정된 스킬들의 핵심 설계 원칙의 요약입니다. 에이전트는 코드 작성 시 이 규약들을 기본 전제로 삼아야 합니다.

- **계층형 아키텍처 (`backend-dev-guidelines`)**: `Routes` → `Controllers` → `Services` → `Repositories` 의 단방향 의존성을 철저히 지킵니다. Controllers는 비즈니스 로직을 포함하지 않습니다.
- **타입스크립트 엄격성 (`typescript-guidelines`)**: `any` 타입의 사용을 지양하고 명확한 타입을 부여하며, 읽기 전용 속성과 안전한 에러 추론(`unknown`)을 수행합니다.
- **입력값 검증 (`zod-validation-expert`)**: 컨트롤러로 들어오는 외부의 모든 입력값은 Zod 스키마를 사용하여 엄격하게 검증합니다.
- **단일 환경 설정 (Config)**: `process.env`를 비즈니스 로직에서 직접 참조하지 않고 Zod로 검증된 `unifiedConfig`를 통해서만 접근합니다.
- **중앙 집중식 에러 및 추적 (Error & Logging)**:
  - 컨트롤러 내 수동 `try/catch` 대신 `asyncErrorWrapper`를 사용하여 전역 에러 바운더리로 에러를 넘깁니다.
  - 로그는 `Pino` 기반의 구조화된 JSON 형태로 출력하며 민감 정보(PII)는 차단(Redact)합니다.
- **일관된 API 응답 (`api-design-standards`)**: 성공/실패 응답 형태와 페이지네이션 메타데이터는 프로젝트 표준화된 엔벨로프(Envelope) 포맷을 사용합니다.
- **인증 및 인가 (Auth)**: Custom JWT 방식(`AuthMiddleware`)으로 엑세스 토큰 및 캐싱을 검증하고, `AdminLevelMiddleware`를 통해 권한을 분리합니다.
