import next from "eslint-config-next";

const config = [
  ...next,
  { ignores: [".next/**", "coverage/**", ".data/**", "drizzle/**", "playwright-report/**"] },
];

export default config;
