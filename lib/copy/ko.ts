// 화면 문구 색인(6차 고침 ② — 문구 한곳). 영역마다 lib/copy/<영역>.ts · 화면은 자기 영역 파일을 바로 import한다(이 색인은 검사 · 훑어보기용)
// 확장자 .ts까지 — Node 점검 스크립트(scripts/*.mjs)가 이 파일을 바로 읽는다(tsconfig allowImportingTsExtensions)
import { common } from "./common.ts"
import { shell } from "./shell.ts"
import { platform } from "./platform.ts"
import { dashboard } from "./dashboard.ts"
import { me } from "./me.ts"
import { audit } from "./audit.ts"
import { admins } from "./admins.ts"
import { b2b } from "./b2b.ts"
import { stats } from "./stats.ts"
import { config } from "./config.ts"
import { grades } from "./grades.ts"
import { payments } from "./payments.ts"
import { accounts } from "./accounts.ts"
import { signups } from "./signups.ts"
import { categories } from "./categories.ts"
import { products } from "./products.ts"
import { excel } from "./excel.ts"
import { orders } from "./orders.ts"
import { quotes } from "./quotes.ts"
import { notices } from "./notices.ts"
import { banners } from "./banners.ts"
import { inquiries } from "./inquiries.ts"
import { faqs } from "./faqs.ts"

export const ko = {
  common,
  shell,
  platform,
  dashboard,
  me,
  audit,
  admins,
  b2b,
  stats,
  config,
  grades,
  payments,
  accounts,
  signups,
  categories,
  products,
  excel,
  orders,
  quotes,
  notices,
  banners,
  inquiries,
  faqs,
} as const
