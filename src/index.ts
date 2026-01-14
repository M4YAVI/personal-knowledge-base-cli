#!/usr/bin/env node

import { Command } from 'commander';
import * as prompts from '@clack/prompts';
import { initializeDatabase, closeDatabase } from './db/schema.js';
import { KnowledgeBase } from './knowledge-base.js';
import { ChatManager } from './chat.js';
import { GeminiEmbedder } from './embeddings/gemini.js';
import { validateConfig, logConfigStatus } from './config.js';

const db = initializeDatabase();
const embedder = new GeminiEmbedder();
const kb = new KnowledgeBase(db, embedder);

const program = new Command();

program
    .name('kb')
    .description('🧠 Personal Knowledge Base RAG CLI')
    .version('1.0.0');

// Check configuration on startup
const configErrors = validateConfig();
if (configErrors.length > 0) {
    console.error('\n⚠️  Configuration Issues:');
    configErrors.forEach((err) => console.error(`  ${err}`));
    console.error('\n📝 Set these in your .env file\n');
    process.exit(1);
}

logConfigStatus();

// SAVE COMMAND
program
    .command('save')
    .description('💾 Save an AI response to your knowledge base')
    .action(async () => {
        const response = await prompts.text({
            message: 'Paste the AI response:',
        });

        if (prompts.isCancel(response)) {
            console.log('Cancelled');
            return;
        }

        const source = (await prompts.select({
            message: 'Source model:',
            options: [
                { value: 'groq', label: 'Groq' },
                { value: 'google', label: 'Google (Gemini)' },
            ],
        })) as 'groq' | 'google';

        if (prompts.isCancel(source)) {
            console.log('Cancelled');
            return;
        }

        const topic = await prompts.text({ message: 'Topic/Category:' });
        if (prompts.isCancel(topic)) {
            console.log('Cancelled');
            return;
        }

        const tagsStr = await prompts.text({ message: 'Tags (comma-separated):' });

        // FIX 1: Properly handle tagsStr input
        let tags: string[] = [];
        if (typeof tagsStr === 'string') {
            tags = tagsStr.split(',').map((t) => t.trim()).filter((t) => t.length > 0);
        }

        const quality = (await prompts.select({
            message: 'Quality rating:',
            options: [
                { value: 5, label: '5 - Excellent' },
                { value: 4, label: '4 - Good' },
                { value: 3, label: '3 - Average' },
                { value: 2, label: '2 - Poor' },
                { value: 1, label: '1 - Bad' },
            ],
        })) as number;

        if (prompts.isCancel(quality)) {
            console.log('Cancelled');
            return;
        }

        const encrypt = await prompts.confirm({
            message: 'Encrypt this response?',
            initialValue: false,
        });

        if (prompts.isCancel(encrypt)) {
            console.log('Cancelled');
            return;
        }

        const s = prompts.spinner();
        s.start('Saving response...');

        try {
            const id = await kb.save(response as string, source, tags, topic as string, quality, encrypt as boolean);
            s.stop(`✅ Saved with ID: ${id}`);
        } catch (error) {
            s.stop('❌ Error saving response');
            console.error(error);
        }
    });

// LIST COMMAND
program
    .command('list')
    .description('📚 List saved responses')
    .option('--topic <string>', 'Filter by topic')
    .option('--min-quality <number>', 'Minimum quality rating', '1')
    .option('--limit <number>', 'Number of results', '20')
    .action(async (options) => {
        try {
            const responses = await kb.list({
                topic: options.topic,
                minQuality: parseInt(options.minQuality),
                limit: parseInt(options.limit),
            });

            if (responses.length === 0) {
                console.log('\n📭 No saved responses found.\n');
                return;
            }

            console.log(`\n📚 Found ${responses.length} responses:\n`);
            responses.forEach((resp, i) => {
                console.log(
                    `${i + 1}. [${resp.source.toUpperCase()}] ${resp.topic} - Quality: ${resp.quality_rating}/5`
                );
                console.log(`   Tags: ${resp.tags.join(', ') || 'none'}`);
                console.log(
                    `   ${resp.response.substring(0, 100)}${resp.response.length > 100 ? '...' : ''}`
                );
                console.log(`   ID: ${resp.id}\n`);
            });
        } catch (error) {
            console.error('Error listing responses:', error);
        }
    });

// SEARCH COMMAND
program
    .command('search <query>')
    .description('🔍 Search your knowledge base')
    .option('--limit <number>', 'Number of results', '5')
    .action(async (query, options) => {
        const s = prompts.spinner();
        s.start('Searching...');

        try {
            const results = await kb.retrieve(query, { limit: parseInt(options.limit) });

            s.stop();

            if (results.length === 0) {
                console.log('\n❌ No matching responses found.\n');
                return;
            }

            console.log(`\n🔍 Found ${results.length} matching responses:\n`);
            results.forEach((resp, i) => {
                console.log(
                    `${i + 1}. [${resp.source}] ${resp.topic} - Quality: ${resp.quality_rating}/5`
                );
                console.log(`   Tags: ${resp.tags.join(', ') || 'none'}`);
                console.log(
                    `   ${resp.response.substring(0, 150)}${resp.response.length > 150 ? '...' : ''}\n`
                );
            });
        } catch (error) {
            s.stop();
            console.error('Error searching:', error);
        }
    });

// CHAT COMMAND
program
    .command('chat')
    .description('💬 Interactive chat with RAG context')
    .option('--model <type>', 'Model to use (groq|google)', 'groq')
    .action(async (options) => {
        console.log('\n💬 Starting chat session (type "exit" to quit)\n');

        const chatManager = new ChatManager();

        const askQuestion = async () => {
            const userInput = await prompts.text({
                message: 'You:',
            });

            if (prompts.isCancel(userInput) || (typeof userInput === 'string' && userInput.toLowerCase() === 'exit')) {
                console.log('\n👋 Goodbye!\n');
                process.exit(0);
            }

            const s = prompts.spinner();
            s.start('Searching knowledge base...');

            try {
                const relevant = await kb.retrieve(userInput as string, { limit: 3 });
                s.stop(`✓ Found ${relevant.length} relevant responses`);

                const s2 = prompts.spinner();
                s2.start('Generating response...');

                const response = await chatManager.chat(
                    userInput as string,
                    relevant,
                    options.model as 'groq' | 'google'
                );

                s2.stop();

                console.log(`\n🤖 Assistant:\n${response}\n`);

                // Ask if they want to save
                const shouldSave = await prompts.confirm({
                    message: 'Save this response to knowledge base?',
                    initialValue: false,
                });

                // FIX 2: Properly handle shouldSave confirmation
                if (shouldSave === true) {
                    const tagsInput = await prompts.text({ message: 'Tags (comma-separated):' });

                    let saveTags: string[] = [];
                    if (typeof tagsInput === 'string') {
                        saveTags = tagsInput.split(',').map((t) => t.trim()).filter((t) => t.length > 0);
                    }

                    const topic = await prompts.text({ message: 'Topic:' });

                    if (prompts.isCancel(topic)) {
                        console.log('Cancelled saving');
                        await askQuestion();
                        return;
                    }

                    const quality = (await prompts.select({
                        message: 'Quality:',
                        options: [
                            { value: 5, label: '5 - Excellent' },
                            { value: 4, label: '4 - Good' },
                            { value: 3, label: '3 - Average' },
                        ],
                    })) as number;

                    const s3 = prompts.spinner();
                    s3.start('Saving...');

                    try {
                        await kb.save(response, options.model as 'groq' | 'google', saveTags, topic as string, quality);
                        s3.stop('✅ Response saved!');
                    } catch (error) {
                        s3.stop('❌ Error saving response');
                        console.error(error);
                    }
                }

                await askQuestion();
            } catch (error) {
                s.stop();
                console.error('❌ Error:', error);
                await askQuestion();
            }
        };

        await askQuestion();
    });

// DELETE COMMAND
program
    .command('delete <id>')
    .description('🗑️  Delete a saved response')
    .action(async (id) => {
        const confirm = await prompts.confirm({
            message: `Delete response ${id}?`,
            initialValue: false,
        });

        if (confirm !== true) {
            console.log('Cancelled');
            return;
        }

        try {
            await kb.delete(id);
            console.log('✅ Response deleted!');
        } catch (error) {
            console.error('Error deleting:', error);
        }
    });

// STATS COMMAND
program
    .command('stats')
    .description('📊 Show knowledge base statistics')
    .action(async () => {
        try {
            const stats = await kb.getStats();
            const tagStats = await kb.getTagStats();

            console.log('\n📊 Knowledge Base Statistics\n');
            console.log(`  📝 Total Responses: ${stats.totalResponses}`);
            console.log(`  📂 Topics: ${stats.topicCount}`);
            console.log(`  ⭐ Average Quality: ${stats.averageQuality}/5`);
            console.log(`  🔄 Source Breakdown:`);
            console.log(`     • Groq: ${stats.sourceBreakdown.groq}`);
            console.log(`     • Google: ${stats.sourceBreakdown.google}`);

            // FIX 3: Properly handle tagStats display with correct backtick
            if (tagStats.length > 0) {
                console.log('\n  🏷️  Top Tags:');
                tagStats.slice(0, 10).forEach((stat) => {
                    console.log(`     • ${stat.tag}: ${stat.count}`);
                });
            }

            console.log();
        } catch (error) {
            console.error('Error getting stats:', error);
        }
    });

try {
    program.parse(process.argv);
} catch (error) {
    console.error('Fatal Error:', error);
    process.exit(1);
}

// Cleanup on exit
process.on('exit', () => {
    closeDatabase(db);
});