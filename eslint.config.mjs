import { defineConfig, globalIgnores } from "eslint/config"
import nextVitals from "eslint-config-next/core-web-vitals"
import nextTs from "eslint-config-next/typescript"

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // 화면 코드는 목(lib/mock)을 부르지 않는다 — 데이터는 연결층(lib/api/server.ts · client.ts).
  // 목을 부르는 곳은 연결층 lib/api/server.ts · server-biz.ts(목 모드)와 목 Route Handler(app/api/** · 목 그림 주소 app/mock-media/** — 1.4.0)뿐이다(사용자 웹과 같은 규칙)
  {
    files: [
      "app/**/*.{ts,tsx}",
      "components/**/*.{ts,tsx}",
      "lib/**/*.{ts,tsx}",
    ],
    ignores: [
      "app/api/**",
      "app/mock-media/**",
      "lib/api/server.ts",
      "lib/api/server-biz.ts",
      "lib/mock/**",
    ],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "@/lib/mock",
                "@/lib/mock/*",
                "**/lib/mock",
                "**/lib/mock/*",
              ],
              message:
                "화면 코드는 목을 부르지 않는다 — 데이터는 lib/api(server.ts · client.ts)",
            },
          ],
        },
      ],
    },
  },
  // 루트 오류 틀(app/global-error.tsx)의 「홈으로」는 일반 <a>다 — 루트 레이아웃이 깨진 상태라 쪽을 새로 불러온다(Link를 쓰지 않는다).
  // 줄 위 eslint-disable로 끄지 않고 파일 단위로 끈다: 이 규칙은 app 폴더의 쪽 목록으로 울린다(app/(admin)/page.tsx → 「/」).
  // 「/」 쪽이 없는 때(첫 화면을 지우고 새로 쓰기 전)에는 줄 위 disable이 「쓰이지 않는 disable」 경고가 되어 lint가 깨졌다
  {
    files: ["app/global-error.tsx"],
    rules: { "@next/next/no-html-link-for-pages": "off" },
  },
  globalIgnores([
    ".next/**",
    ".next-*/**",
    ".backend/**",
    // 에이전트 worktree(레포 안 .claude/worktrees — 나눠 만든 가지 · git 로컬 제외)
    ".claude/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "lib/api/schema.d.ts",
  ]),
])

export default eslintConfig
