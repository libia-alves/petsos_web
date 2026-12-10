// Chave pública do Cloudflare Turnstile. Vazia = captcha desligado (desenvolvimento)
export const TURNSTILE_SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY || '';
export const isCaptchaEnabled = Boolean(TURNSTILE_SITE_KEY);
