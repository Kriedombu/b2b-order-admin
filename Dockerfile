# 어드민 웹 이미지(W7 — Cloud Run · 백엔드 레포 deploy/가 이 레포의 커밋된 소스를 amd64로 빌드) — Node 24.18 · Next standalone · 비루트
# 빌드 인자(빌드 때 박힘 — 바뀌면 다시 빌드): NEXT_PUBLIC_SENTRY_DSN · NEXT_PUBLIC_SENTRY_ENVIRONMENT(staging · production) · DEPLOY_ENV(stg · prod — 어드민은 지금 쓰지 않는다: noindex는 운영에도 · next.config.ts)
#   빌드 단계에만 받는다 — 실행 단계에는 ARG · ENV로 남지 않는다(docker history). NEXT_PUBLIC_*는 Next가 브라우저 묶음에 글자로 박는다(공개 값 — DSN은 비밀이 아니다)
# 실행 때 값(Cloud Run 환경 변수 — 이미지에 넣지 않는다): API_BACKEND_URL · INTERNAL_SECRET(어드민 표면 비밀) · PORT(Cloud Run이 준다 — 기본 8080)
# 검토 빌드(NEXT_PUBLIC_REVIEW=1)는 배포하지 않는다 — pnpm build가 0으로 박는다
# 맥(Apple silicon)에서 Cloud Run용은 --platform linux/amd64(docs.cloud.google.com/run/docs/container-contract)
# 들어가는 파일은 .dockerignore(들일 것만 적는 꼴) — 확인: docker run --rm --entrypoint find <이미지> /app -path /app/node_modules -prune -o -type f -print

FROM node:24.18.0-trixie-slim AS build
WORKDIR /app
# packageManager(pnpm@11.24.0)를 corepack이 그대로 받는다 · pnpm-workspace.yaml의 allowBuilds(sharp 등)도 같이
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
ARG NEXT_PUBLIC_SENTRY_DSN=""
ARG NEXT_PUBLIC_SENTRY_ENVIRONMENT=""
ARG DEPLOY_ENV=""
# NEXT_OUTPUT=standalone — next.config.ts가 이때만 standalone(게이트 · 손 시험은 next start 그대로)
RUN NEXT_OUTPUT=standalone NEXT_TELEMETRY_DISABLED=1 pnpm build

FROM node:24.18.0-trixie-slim
ENV NODE_ENV=production \
  NEXT_TELEMETRY_DISABLED=1 \
  HOSTNAME=0.0.0.0 \
  PORT=8080
WORKDIR /app
# standalone은 public · .next/static을 담지 않는다(Next 문서 output — 손으로 옮긴다) · .next/cache를 쓸 수 있게 node가 갖는다
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
USER node
EXPOSE 8080
# server.js가 PORT · HOSTNAME을 읽는다 — package.json start의 3100 고정은 로컬 그대로
CMD ["node", "server.js"]
