/**
 * Errors only. Sentry collects request bodies, cookies, addresses and user data by default; here they
 * would hold learners' answers, emails and password reset tokens, so all of it is switched off.
 */
export const SENTRY_OPTIONS = {
  tracesSampleRate: 0,
  dataCollection: {
    userInfo: false,
    cookies: false,
    httpHeaders: false,
    httpBodies: [],
    urlQueryParams: false,
    databaseQueryData: false,
    genAI: { inputs: false, outputs: false },
  },
};
