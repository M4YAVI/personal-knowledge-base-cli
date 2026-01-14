export interface SavedResponse {
    id: string;
    response: string;
    source: 'groq' | 'google';
    tags: string[];
    topic: string;
    quality_rating: number;
    timestamp: number;
    encrypted: boolean;
}

export interface ChatMessage {
    role: 'user' | 'assistant';
    content: string;
    timestamp?: number;
}

export interface ChatContext {
    messages: ChatMessage[];
    relevantResponses: SavedResponse[];
}

export interface RetrievalOptions {
    tags?: string[];
    topic?: string;
    minQuality?: number;
    limit?: number;
}

export interface KnowledgeBaseStats {
    totalResponses: number;
    topicCount: number;
    averageQuality: number;
    sourceBreakdown: { groq: number; google: number };

}