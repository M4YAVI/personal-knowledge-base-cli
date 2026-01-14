# 🧠 AI Personal Knowledge Base (CLI)

A powerful CLI tool to save, search, and chat with your AI-generated knowledge. It uses **Google Gemini** for embeddings and chat, and **Groq** for fast inference, stored locally in a SQLite database.

## 🚀 Quick Start

Ensure you have your `.env` file set up with `GOOGLE_API_KEY` and `GROQ_API_KEY`.

```bash
# Install dependencies
npm install

# Build the project
npm run build
```

## 📖 Command Reference

You can run commands using `npm start` followed by the command name.

### 1. 💾 Save Knowledge
Save a piece of text (like a code snippet or AI answer) to your database.

```bash
npm start save
```
**Interactive Prompts:**
- Paste the content.
- Select source (Groq/Google).
- Add topics and tags (e.g., `react, hook` `optimization`).
- Rate quality (1-5).
- Option to encrypt sensitive data.

### 2. 💬 Chat with Context
Chat with an AI that has access to your saved knowledge. It will cite the specific entries it used to answer you.

```bash
npm start chat
```
**Options:**
- `--model groq` (Default) - Uses `moonshotai/kimi-k2-instruct-0905` (Fast)
- `--model google` - Uses `gemini-2.5-flash-lite` (Smart)

Example:
```bash
npm start chat -- --model google
```

### 3. 🔍 Search
Search your knowledge base using semantic search (finding meanings, not just keywords).

```bash
npm start search "how to fix react useeffect loop"
```
**Options:**
- `--limit <number>` - Number of results to show (Default: 5)

### 4. 📚 List Entries
View your saved responses with filters.

```bash
npm start list
```
**Options:**
- `--topic <name>` - Filter by topic.
- `--min-quality <1-5>` - Filter by quality rating.
- `--limit <number>` - Limit results.

Example:
```bash
npm start list -- --topic typescript --min-quality 4
```

### 5. 📊 Statistics
View stats about your knowledge base.

```bash
npm start stats
```

### 6. 🗑️ Delete
Delete a saved response by its ID (found in `list` or `search` output).

```bash
npm start delete <uuid>
```

## 🔐 Encryption
To persist your encryption key (so you don't lose access to encrypted data between sessions), add this to your `.env` file:

```env
KB_ENCRYPTION_KEY=your_64_char_hex_key_here
```
You can generate a key by running:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```
