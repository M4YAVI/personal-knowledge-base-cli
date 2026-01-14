import Database from 'better-sqlite3';
import { v4 as uuidv4 } from 'uuid';
import { GeminiEmbedder } from './embeddings/gemini.js';
import { encryptionService } from './security/encryption.js';
import type { SavedResponse, RetrievalOptions } from './types.js';

export class KnowledgeBase {
    private db: Database.Database;
    private embedder: GeminiEmbedder;
    private responses: Map<string, SavedResponse> = new Map();

    constructor(db: Database.Database, embedder: GeminiEmbedder) {
        this.db = db;
        this.embedder = embedder;
    }

    async save(
        response: string,
        source: 'groq' | 'google',
        tags: string[],
        topic: string,
        quality_rating: number,
        encrypt: boolean = false
    ): Promise<string> {
        const id = uuidv4();
        const timestamp = Date.now();

        // Validate quality rating
        if (quality_rating < 1 || quality_rating > 5) {
            throw new Error('Quality rating must be between 1 and 5');
        }

        // Encrypt response if requested
        let storedResponse = response;
        let isEncrypted = false;
        if (encrypt) {
            storedResponse = encryptionService.encrypt(response);
            isEncrypted = true;
        }

        try {
            // Generate embedding
            const embedding = await this.embedder.embed(response);

            // Store in SQLite
            const stmt = this.db.prepare(`
        INSERT INTO responses (id, response, source, tags, topic, quality_rating, timestamp, encrypted)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `);

            stmt.run(
                id,
                storedResponse,
                source,
                JSON.stringify(tags),
                topic,
                quality_rating,
                timestamp,
                isEncrypted ? 1 : 0
            );

            // Store embedding metadata
            const embeddingStmt = this.db.prepare(`
        INSERT INTO embeddings (id, response_id, embedding_vector)
        VALUES (?, ?, ?)
      `);

            embeddingStmt.run(uuidv4(), id, JSON.stringify(embedding));

            // Cache in memory
            this.responses.set(id, {
                id,
                response,
                source,
                tags,
                topic,
                quality_rating,
                timestamp,
                encrypted: isEncrypted,
            });

            return id;
        } catch (error) {
            console.error('Error saving response:', error);
            throw error;
        }
    }

    async retrieve(query: string, options: RetrievalOptions = {}): Promise<SavedResponse[]> {
        const { tags = [], topic, minQuality = 1, limit = 5 } = options;

        try {
            // Generate query embedding
            const queryEmbedding = await this.embedder.embed(query);

            // Get all responses with their embeddings for similarity search
            const stmt = this.db.prepare(`
        SELECT r.*, e.embedding_vector
        FROM responses r
        LEFT JOIN embeddings e ON r.id = e.response_id
        WHERE r.quality_rating >= ?
      `);

            const params: any[] = [minQuality];
            let query_str = `
        SELECT r.*, e.embedding_vector
        FROM responses r
        LEFT JOIN embeddings e ON r.id = e.response_id
        WHERE r.quality_rating >= ?
      `;

            if (topic) {
                query_str += ` AND r.topic = ?`;
                params.push(topic);
            }

            const fullStmt = this.db.prepare(query_str);
            const rows = fullStmt.all(...params) as any[];

            // Calculate similarity scores
            const scored = rows
                .map((row) => {
                    let similarity = 0;
                    if (row.embedding_vector) {
                        try {
                            const embedding = JSON.parse(row.embedding_vector);
                            similarity = this.cosineSimilarity(queryEmbedding, embedding);
                        } catch (e) {
                            similarity = 0;
                        }
                    }

                    return {
                        ...row,
                        similarity,
                        tags: JSON.parse(row.tags),
                        response: row.encrypted ? encryptionService.decrypt(row.response) : row.response,
                        encrypted: Boolean(row.encrypted),
                    };
                })
                .sort((a, b) => b.similarity - a.similarity)
                .slice(0, limit);

            return scored;
        } catch (error) {
            console.error('Error retrieving responses:', error);
            throw error;
        }
    }

    async list(options: RetrievalOptions = {}): Promise<SavedResponse[]> {
        const { topic, minQuality = 1, limit = 100 } = options;

        try {
            let query = 'SELECT * FROM responses WHERE quality_rating >= ?';
            const params: any[] = [minQuality];

            if (topic) {
                query += ' AND topic = ?';
                params.push(topic);
            }

            query += ' ORDER BY timestamp DESC LIMIT ?';
            params.push(limit);

            const stmt = this.db.prepare(query);
            const rows = stmt.all(...params) as any[];

            return rows.map((row) => ({
                ...row,
                tags: JSON.parse(row.tags),
                response: row.encrypted ? encryptionService.decrypt(row.response) : row.response,
                encrypted: Boolean(row.encrypted),
            }));
        } catch (error) {
            console.error('Error listing responses:', error);
            throw error;
        }
    }

    async delete(id: string): Promise<boolean> {
        try {
            const stmt = this.db.prepare('DELETE FROM responses WHERE id = ?');
            stmt.run(id);
            this.responses.delete(id);
            return true;
        } catch (error) {
            console.error('Error deleting response:', error);
            throw error;
        }
    }

    async getTopics(): Promise<string[]> {
        try {
            const stmt = this.db.prepare('SELECT DISTINCT topic FROM responses ORDER BY topic');
            const rows = stmt.all() as any[];
            return rows.map((r) => r.topic);
        } catch (error) {
            console.error('Error getting topics:', error);
            return [];
        }
    }

    async getTagStats(): Promise<{ tag: string; count: number }[]> {
        try {
            const stmt = this.db.prepare('SELECT tags FROM responses');
            const rows = stmt.all() as any[];

            const tagCount: { [key: string]: number } = {};
            rows.forEach((row) => {
                const tags = JSON.parse(row.tags);
                tags.forEach((tag: string) => {
                    tagCount[tag] = (tagCount[tag] || 0) + 1;
                });
            });

            return Object.entries(tagCount)
                .map(([tag, count]) => ({ tag, count }))
                .sort((a, b) => b.count - a.count);
        } catch (error) {
            console.error('Error getting tag stats:', error);
            return [];
        }
    }

    async getStats(): Promise<{
        totalResponses: number;
        topicCount: number;
        averageQuality: number;
        sourceBreakdown: { groq: number; google: number };
    }> {
        try {
            const countStmt = this.db.prepare('SELECT COUNT(*) as count FROM responses');
            const { count } = countStmt.get() as { count: number };

            const topicStmt = this.db.prepare('SELECT COUNT(DISTINCT topic) as count FROM responses');
            const { count: topicCount } = topicStmt.get() as { count: number };

            const avgStmt = this.db.prepare('SELECT AVG(quality_rating) as avg FROM responses');
            const { avg } = avgStmt.get() as { avg: number };

            const sourceStmt = this.db.prepare(`
        SELECT source, COUNT(*) as count FROM responses GROUP BY source
      `);
            const sourceRows = sourceStmt.all() as any[];

            const sourceBreakdown = { groq: 0, google: 0 };
            sourceRows.forEach((row) => {
                if (row.source === 'groq') sourceBreakdown.groq = row.count;
                if (row.source === 'google') sourceBreakdown.google = row.count;
            });

            return {
                totalResponses: count,
                topicCount,
                averageQuality: Math.round(avg * 100) / 100,
                sourceBreakdown,
            };
        } catch (error) {
            console.error('Error getting stats:', error);
            return {
                totalResponses: 0,
                topicCount: 0,
                averageQuality: 0,
                sourceBreakdown: { groq: 0, google: 0 },
            };
        }
    }

    private cosineSimilarity(a: number[], b: number[]): number {
        if (a.length !== b.length) return 0; // Guard against mismatched array lengths
        const dotProduct = a.reduce((sum, val, i) => sum + val * (b[i] ?? 0), 0);
        const magnitudeA = Math.sqrt(a.reduce((sum, val) => sum + val * val, 0));
        const magnitudeB = Math.sqrt(b.reduce((sum, val) => sum + val * val, 0));

        if (magnitudeA === 0 || magnitudeB === 0) return 0;
        return dotProduct / (magnitudeA * magnitudeB);
    }
}