import { createEnv } from '@t3-oss/env-core';
import { z } from 'zod';
import 'dotenv/config'; // Load .env file automatically

export const env = createEnv({
    server: {
        GOOGLE_API_KEY: z.string().min(1, 'GOOGLE_API_KEY is required'),
        GROQ_API_KEY: z.string().min(1, 'GROQ_API_KEY is required'),
        KB_ENCRYPTION_KEY: z.string().optional(),
        NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    },
    runtimeEnv: process.env,
    emptyStringAsUndefined: true,
});
