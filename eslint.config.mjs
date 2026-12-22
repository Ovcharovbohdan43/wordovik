import next from "eslint-config-next";

const config = [
  ...next,
  { ignores: [".next/**", ".next-*/**", "coverage/**", ".data/**", "drizzle/**", "playwright-report/**"] },
];

export default config;
