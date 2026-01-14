import path from 'path';
import { fileURLToPath } from 'url';
import { env } from './env.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

export const CONFIG = {
    // Database
    DB_PATH: path.join(rootDir, 'data/knowledge.db'),
    CHROMA_PATH: path.join(rootDir, 'data/chroma'),

    // API Keys
    GOOGLE_API_KEY: env.GOOGLE_API_KEY,
    GROQ_API_KEY: env.GROQ_API_KEY,
    KB_ENCRYPTION_KEY: env.KB_ENCRYPTION_KEY,

    // Embedding Models
    EMBEDDING_MODEL: 'text-embedding-004',
    CHAT_MODELS: {
        google: 'gemini-2.5-flash-lite',
        groq: 'moonshotai/kimi-k2-instruct-0905',
    },

    // RAG Configuration
    DEFAULT_RETRIEVAL_LIMIT: 5,
    DEFAULT_MIN_QUALITY: 1,
    MAX_CONTEXT_RESPONSES: 10,

    // Chat Configuration
    CHAT_TEMPERATURE: 0.7,
    CHAT_MAX_TOKENS: 1024,

    // Validation
    QUALITY_RATING_MIN: 1,
    QUALITY_RATING_MAX: 5,
};

export function validateConfig(): string[] {
    // T3 Env handles validation on import
    return [];
}

export function logConfigStatus(): void {
    console.log('\n📋 Configuration Status:');
    console.log(`  Google API Key: ${CONFIG.GOOGLE_API_KEY ? '✓' : '✗'}`);
    console.log(`  Groq API Key: ${CONFIG.GROQ_API_KEY ? '✓' : '✗'}`);
    console.log(`  Encryption: ${CONFIG.KB_ENCRYPTION_KEY ? '✓ (Custom)' : '⚠ (Auto-generated)'}\n`);
}