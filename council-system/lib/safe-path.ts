// Redirect targets taken from a URL: only same-site paths ("/x"), never "//evil.com", "/\evil.com" or
// "https://...". Anything else falls back to the dashboard. Open-redirect guard for the auth routes.
export const safePath = (p: string | null | undefined) => (p && /^\/(?![/\\])/.test(p) ? p : "/dashboard");
