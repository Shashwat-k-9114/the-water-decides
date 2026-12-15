import next from "eslint-config-next/core-web-vitals";
import ts from "eslint-config-next/typescript";
const config = [...next, ...ts, { ignores: [".next/**", "test-results/**", "playwright-report/**", "shoot.mjs", "next-env.d.ts"] }];
export default config;
