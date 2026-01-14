import { GoogleGenerativeAI } from '@google/generative-ai';

const client = new GoogleGenerativeAI(process.env.GOOGLE_API_KEY || '');

export class GeminiEmbedder {
    async embed(text: string): Promise<number[]> {
        try {
            const model = client.getGenerativeModel({ model: 'text-embedding-004' });
            const result = await model.embedContent(text);
            return result.embedding.values;
        } catch (error) {
            console.error('Embedding error:', error);
            throw new Error(`Failed to embed text: ${error}`);
        }
    }

    async embedBatch(texts: string[]): Promise<number[][]> {
        try {
            const embeddings = await Promise.all(texts.map((text) => this.embed(text)));
            return embeddings;
        } catch (error) {
            console.error('Batch embedding error:', error);
            throw new Error(`Failed to embed batch: ${error}`);
        }
    }
}

export const geminiEmbedder = new GeminiEmbedder();