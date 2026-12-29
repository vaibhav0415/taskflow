import dotenv from "dotenv";

dotenv.config({ quiet: true });

function required(name) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Missing environment variable: ${name}`);
  return value;
}

export const config = {
  port: Number(process.env.PORT) || 4001,
  isProd: process.env.NODE_ENV === "production",
  isTest: process.env.NODE_ENV === "test",
  get mongoUri() {
    return required("MONGODB_URI");
  },
  get jwtSecret() {
    return required("JWT_SECRET_KEY");
  },
  mailUrl: process.env.MAIL_WEBHOOK_URL?.trim(),
  mailSecret: process.env.MAIL_WEBHOOK_SECRET?.trim(),
  // Production without a mail setup keeps plain signup, so the site never locks people out.
  get verifyEmail() {
    return Boolean(this.mailUrl && this.mailSecret) || !this.isProd;
  },
  frontendUrl: process.env.FRONTEND_URL?.trim() || "http://localhost:5173",
};
