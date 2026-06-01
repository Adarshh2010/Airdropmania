export const MARKETING_BASE_URL =
  process.env.NEXT_PUBLIC_MARKETING_BASE_URL ?? "https://amotcx.com";

export const APP_BASE_URL =
  process.env.NEXT_PUBLIC_APP_BASE_URL ?? "https://app.amotcx.com";

export function appUrl(path = "/") {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${APP_BASE_URL}${normalized}`;
}

export function marketingUrl(path = "/") {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${MARKETING_BASE_URL}${normalized}`;
}

export const APP_ROUTES = {
  login: appUrl("/login"),
  register: appUrl("/register"),
  dashboard: appUrl("/dashboard"),
  wallet: appUrl("/wallet"),
  createOrder: appUrl("/create-order"),
  transactions: appUrl("/transactions"),
  referrals: appUrl("/referrals"),
  paymentMethods: appUrl("/payment-methods"),
  profile: appUrl("/profile"),
  support: appUrl("/support"),
} as const;
