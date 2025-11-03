# MySQL Chat Application with Claude and MCP

A sample application that allows you to chat with a MySQL database using Claude AI and the Model Context Protocol (MCP).

## Architecture

The application consists of two components:

1. **MCP Server** (`mcp-server/`): Provides tools for interacting with MySQL database
2. **Client** (`client/`): Chat interface that uses Claude AI to understand natural language queries and interact with the database

## Features

- Natural language queries to MySQL database
- Three MCP tools:
  - `query_database`: Execute any SQL query
  - `list_tables`: List all tables in the database
  - `describe_table`: Get the schema of a specific table
- Interactive chat interface
- Automatic tool selection by Claude

## Prerequisites

- Node.js (v18 or higher)
- MySQL database access
- Anthropic API key

## Setup

1. Install dependencies:

```bash
# Install MCP server dependencies
cd mcp-server
npm install

# Install client dependencies
cd ../client
npm install
```

2. Configuration is already set up in `.env` file with your database credentials.

## Usage

Run the client application:

```bash
cd client
npm start
```

## Example Queries

Try asking questions like:

- "What tables are in the database?"
- "Show me the structure of the users table"
- "How many records are in the orders table?"
- "What are the top 5 customers by order count?"
- "Show me all users created in the last month"

## How It Works

1. You type a natural language question
2. The client sends your question to Claude
3. Claude decides which MCP tools to use
4. The MCP server executes SQL queries against your MySQL database
5. Results are returned to Claude
6. Claude formats and explains the results in natural language

## Security Note

The `.env` file contains sensitive credentials. Make sure it's in `.gitignore` and never commit it to version control.

## Database Configuration

Current connection:
- Host: kaay-migration.cre2ksyiyonw.us-east-1.rds.amazonaws.com
- Database: generic_chat_bot
- User: austin.chat

## Troubleshooting

- If you get connection errors, verify your database credentials in `.env`
- Make sure your database allows connections from your IP address
- Check that Node.js version is 18 or higher: `node --version`
