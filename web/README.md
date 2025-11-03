# MySQL Chat Application with MCP

A beautiful web application that lets you chat with your MySQL database using natural language, powered by Claude AI and the Model Context Protocol (MCP).

## ✨ Features

### 🚀 Core Features
- **Natural Language Queries**: Ask questions about your database in plain English
- **Real-time Streaming**: See responses appear word-by-word as they're generated
- **MCP Visualization**: Watch how your query flows through the system
- **Response Timer**: See exactly how long each query takes
- **Database Config UI**: Easily configure database credentials from the frontend

### 🔧 MCP Tools
- `query_database` - Execute SQL queries
- `list_tables` - List all database tables
- `describe_table` - Get table structure and schema

### 🎨 User Interface
- Modern, responsive design
- Works on desktop and mobile
- Real-time MCP flow visualization
- Tool call tracking with timing
- Database configuration panel

## 🏗️ Architecture

```
┌─────────┐     ┌──────────┐     ┌────────────┐     ┌──────────┐
│   You   │ --> │ Claude AI│ --> │ MCP Server │ --> │ MySQL DB │
│ (User)  │     │          │     │  (Tools)   │     │          │
└─────────┘     └──────────┘     └────────────┘     └──────────┘
```

### How MCP Makes This Possible

**Without MCP:**
1. You ask a question
2. Claude generates SQL
3. You manually copy and run the SQL
4. You copy results back to Claude
5. Claude explains the results

**With MCP:**
1. You ask a question
2. Claude automatically uses MCP tools to query the database
3. Results flow back through MCP
4. Claude provides instant answers

MCP acts as a bridge, giving Claude the ability to interact with your database autonomously through standardized tools.

## 🚀 Quick Start

### Prerequisites
- Node.js 18+
- MySQL database
- Anthropic API key

### Installation

1. **Install dependencies:**
   ```bash
   cd mysql-chat-app
   npm run install-all
   ```

2. **Configure environment (already set up in `.env`):**
   ```env
   ANTHROPIC_API_KEY=your_key_here
   DB_HOST=your_database_host
   DB_PORT=3306
   DB_USER=your_username
   DB_PASSWORD=your_password
   DB_NAME=your_database
   ```

3. **Start the application:**
   ```bash
   cd web/backend
   npm start
   ```

4. **Open your browser:**
   ```
   http://localhost:3000
   ```

## 💡 Example Questions

Try asking:

- "What tables are in the database?"
- "How many chat messages are there?"
- "Show me all tenants"
- "Describe the structure of the users table"
- "Which clients have sent the most messages?"
- "What are the most recent 10 chat messages?"

## 📊 MCP Visualization

The application includes a real-time visualization showing:

1. **Query Flow**: Watch your question travel from you → Claude → MCP → Database
2. **Tool Calls**: See which MCP tools Claude uses
3. **Timing**: View how long each step takes
4. **Tool Results**: Monitor database query execution

## ⚙️ Configuration

### Using the UI

Click the "⚙️ Database Config" button in the header to:
- Change database credentials
- Switch databases
- Update connection settings

**Note**: You'll need to restart the server for changes to take effect.

### Environment Variables

All sensitive configuration is stored in `.env`:

```env
ANTHROPIC_API_KEY=...    # Your Claude API key
DB_HOST=...              # Database host
DB_PORT=3306             # Database port
DB_USER=...              # Database username
DB_PASSWORD=...          # Database password
DB_NAME=...              # Database name
PORT=3000                # Web server port
```

## 🎯 Performance

### Response Times (typical)
- Simple queries (list tables): 0.5-1.0s
- Complex queries (joins, aggregations): 1.0-2.5s
- With Claude Haiku: 3-5x faster than Opus

### Model Comparison
- **Haiku**: Fastest, $0.25/$1.25 per million tokens (currently used)
- **Sonnet**: Balanced, $3/$15 per million tokens
- **Opus**: Highest quality, $15/$75 per million tokens

Change model in `web/backend/server.js`:
```javascript
model: 'claude-3-haiku-20240307'  // or sonnet, opus
```

## 🚢 Deployment

See [DEPLOYMENT.md](DEPLOYMENT.md) for detailed deployment instructions for:
- Railway (recommended)
- Render
- Heroku
- DigitalOcean
- Docker

Quick deploy to Railway:
```bash
cd web/backend
railway init
railway up
```

## 🔒 Security

**Important for Production:**
- Never commit `.env` file
- Use read-only database users when possible
- Add authentication (JWT, OAuth)
- Enable rate limiting
- Use HTTPS
- Validate user inputs

## 📁 Project Structure

```
mysql-chat-app/
├── mcp-server/           # MCP server for MySQL
│   ├── index.js         # MCP tool implementations
│   └── package.json
├── web/
│   ├── backend/         # Express API server
│   │   ├── server.js   # Main server with streaming
│   │   └── package.json
│   └── frontend/        # Web UI
│       ├── index.html  # HTML structure
│       ├── styles.css  # Styling
│       └── script.js   # Frontend logic
├── .env                 # Configuration (gitignored)
└── README.md
```

## 🔍 How It Works

### 1. User Asks Question
```
"How many chat messages are there?"
```

### 2. Streaming Starts
- Timer begins
- MCP flow visualization activates
- Loading indicator appears

### 3. Claude Processes
- Receives question with available MCP tools
- Decides to use `query_database` tool
- Generates appropriate SQL query

### 4. MCP Executes
- MCP server receives tool call
- Executes `SELECT COUNT(*) FROM chat_message`
- Returns results to Claude

### 5. Claude Responds
- Formats results in natural language
- Streams response word-by-word
- Response appears in real-time

### 6. Complete
- Timer stops showing total duration
- Tool calls displayed with timing
- MCP flow shows full execution path

## 🎨 Customization

### Change Colors
Edit `web/frontend/styles.css`:
```css
:root {
    --primary-color: #2563eb;  /* Main brand color */
    --success-color: #10b981;  /* Success/active color */
}
```

### Add More Tools
Edit `mcp-server/index.js` to add new database operations.

### Modify UI
- `index.html` - Structure
- `styles.css` - Styling
- `script.js` - Functionality

## 🐛 Troubleshooting

### Connection Issues
- Check database credentials in `.env`
- Ensure database allows remote connections
- Verify firewall rules

### Slow Responses
- Switch to Claude Haiku for faster responses
- Check database query performance
- Ensure good network connectivity

### MCP Not Working
- Check MCP server logs in console
- Verify all dependencies installed
- Ensure correct Node.js version (18+)

## 📝 License

MIT

## 🙏 Acknowledgments

- Built with [Claude](https://www.anthropic.com/) by Anthropic
- Uses [Model Context Protocol (MCP)](https://modelcontextprotocol.io/)
- Powered by [Express.js](https://expressjs.com/)

---

**Ready to chat with your database?** 🚀

Visit http://localhost:3000 and start asking questions!
