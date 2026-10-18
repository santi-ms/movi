import { readEnvironment, validateEnvironment } from "./config/environment.js";

export const env = readEnvironment(process.env);

export function assertEnv() {
  validateEnvironment(env);
}
