import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
  MODEL_BASE_URL: z.string().url(),
  MODEL_API_KEY: z.string().min(1),
  BOSS_AUTH_STATE_PATH: z.string().min(1)
});

export const env = envSchema.parse(process.env);
