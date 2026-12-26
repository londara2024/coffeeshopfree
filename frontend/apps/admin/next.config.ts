import fs from "node:fs";
import path from "node:path";
import type { NextConfig } from "next";

// One settings file for all 3 apps: frontend/.env (template: frontend/.env.example).
// Values already set in the environment win (Docker passes them as build args).
const sharedEnv = path.resolve(__dirname, "../../.env");
if (fs.existsSync(sharedEnv)) process.loadEnvFile(sharedEnv);

const nextConfig: NextConfig = {
  // Served under /admin on the same address as the customer site (localhost:3003/admin/...,
  // or yourdomain.com/admin/... live); npm run dev: localhost:3002/admin.
  basePath: "/admin",
  transpilePackages: ["@mb/ui"],
};

export default nextConfig;
