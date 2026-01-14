import { GoogleGenerativeAI } from '@google/generative-ai';
import { Groq } from 'groq-sdk';
import type { SavedResponse } from './types.js';

const googleClient = new GoogleGenerativeAI(process.env.GOOGLE_API_KEY || '');
const groqClient = new Groq({
    apiKey: process.env.GROQ_API_KEY || '',
});

export class ChatManager {
    private conversationHistory: { role: 'user' | 'assistant'; content: string }[] = [];

    async chat(
        userMessage: string,
        relevantResponses: SavedResponse[],
        model: 'groq' | 'google' = 'groq'
    ): Promise<string> {
        // Build context from relevant responses
        let context = '';
        if (relevantResponses.length > 0) {
            context = 'Based on your saved knowledge:\n\n';
            relevantResponses.forEach((resp, i) => {
                context += `${i + 1}. [${resp.source} - ${resp.topic} (Quality: ${resp.quality_rating}/5)]\n`;
                context += `   ${resp.response.substring(0, 200)}...\n\n`;
            });
        }

        const systemPrompt = `You are a helpful AI assistant with access to a personal knowledge base. 
${context}
Use the knowledge base entries to provide informed responses. Always cite which knowledge base entry you're referencing.`;

        this.conversationHistory.push({ role: 'user', content: userMessage });

        let response: string;

        if (model === 'groq') {
            response = await this.chatGroq(systemPrompt);
        } else {
            response = await this.chatGoogle(systemPrompt);
        }

        this.conversationHistory.push({ role: 'assistant', content: response });

        return response;
    }

    private async chatGroq(systemPrompt: string): Promise<string> {
        const message = await groqClient.chat.completions.create({
            messages: [
                { role: 'system', content: systemPrompt },
                ...this.conversationHistory.map((msg) => ({
                    role: msg.role as 'user' | 'assistant',
                    content: msg.content,
                })),
            ],
            model: 'moonshotai/kimi-k2-instruct-0905',
            temperature: 0.6,
            max_completion_tokens: 4096,
            top_p: 1,
        });

        return message.choices[0]?.message?.content || '';
    }

    private async chatGoogle(systemPrompt: string): Promise<string> {
        const model = googleClient.getGenerativeModel({ model: 'gemini-2.0-flash' });

        const chat = model.startChat({
            generationConfig: {
                temperature: 0.7,
                topP: 1,
                topK: 1,
                maxOutputTokens: 1024,
            },
        });

        const result = await chat.sendMessage(systemPrompt + '\n\nUser: ' + this.conversationHistory.at(-1)?.content);

        return result.response.text();
    }

    clearHistory(): void {
        this.conversationHistory = [];
    }

    getHistory() {
        return this.conversationHistory;
    }
}