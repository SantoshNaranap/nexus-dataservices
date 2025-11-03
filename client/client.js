#!/usr/bin/env node

import Anthropic from '@anthropic-ai/sdk';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { createInterface } from 'readline';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import * as dotenv from 'dotenv';
import { readFileSync } from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Load environment variables from parent directory
const envPath = join(__dirname, '..', '.env');
const envConfig = dotenv.parse(readFileSync(envPath));
Object.assign(process.env, envConfig);

// Initialize Anthropic client
const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

// Initialize MCP client
const mcpClient = new Client(
  {
    name: 'mysql-chat-client',
    version: '1.0.0',
  },
  {
    capabilities: {},
  }
);

// Conversation history
const conversationHistory = [];

// Connect to MCP server
async function connectToMCPServer() {
  const serverPath = join(__dirname, '..', 'mcp-server', 'index.js');

  const transport = new StdioClientTransport({
    command: 'node',
    args: [serverPath],
    env: {
      ...process.env,
      DB_HOST: process.env.DB_HOST,
      DB_PORT: process.env.DB_PORT,
      DB_USER: process.env.DB_USER,
      DB_PASSWORD: process.env.DB_PASSWORD,
      DB_NAME: process.env.DB_NAME,
    },
  });

  await mcpClient.connect(transport);
  console.log('Connected to MCP server');

  // List available tools
  const tools = await mcpClient.listTools();
  console.log('Available tools:', tools.tools.map(t => t.name).join(', '));
  return tools.tools;
}

// Process tool calls from Claude
async function processToolCall(toolName, toolInput) {
  try {
    const result = await mcpClient.callTool({
      name: toolName,
      arguments: toolInput,
    });
    return result.content[0].text;
  } catch (error) {
    return `Error calling tool: ${error.message}`;
  }
}

// Chat with Claude
async function chat(userMessage, availableTools) {
  // Add user message to history
  conversationHistory.push({
    role: 'user',
    content: userMessage,
  });

  // Format tools for Claude API
  const formattedTools = availableTools.map(tool => ({
    name: tool.name,
    description: tool.description,
    input_schema: tool.inputSchema,
  }));

  let continueLoop = true;

  while (continueLoop) {
    // Call Claude API
    const response = await anthropic.messages.create({
      model: 'claude-3-5-sonnet-20241022',
      max_tokens: 4096,
      tools: formattedTools,
      messages: conversationHistory,
    });

    // Add assistant response to history
    conversationHistory.push({
      role: 'assistant',
      content: response.content,
    });

    // Check if Claude wants to use tools
    if (response.stop_reason === 'tool_use') {
      const toolResults = [];

      for (const block of response.content) {
        if (block.type === 'tool_use') {
          console.log(`\n[Tool Call: ${block.name}]`);
          console.log(`Arguments: ${JSON.stringify(block.input, null, 2)}`);

          const result = await processToolCall(block.name, block.input);
          console.log(`Result: ${result.substring(0, 200)}${result.length > 200 ? '...' : ''}`);

          toolResults.push({
            type: 'tool_result',
            tool_use_id: block.id,
            content: result,
          });
        }
      }

      // Add tool results to history
      conversationHistory.push({
        role: 'user',
        content: toolResults,
      });
    } else {
      // Extract text response
      const textBlocks = response.content.filter(block => block.type === 'text');
      const assistantMessage = textBlocks.map(block => block.text).join('\n');

      console.log('\nAssistant:', assistantMessage);
      continueLoop = false;
    }
  }
}

// Main function
async function main() {
  console.log('MySQL Chat Client with Claude');
  console.log('=============================\n');

  // Connect to MCP server
  const availableTools = await connectToMCPServer();

  // Create readline interface
  const rl = createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  console.log('\nYou can now chat with your MySQL database!');
  console.log('Type "exit" to quit.\n');

  const askQuestion = () => {
    rl.question('You: ', async (input) => {
      const message = input.trim();

      if (message.toLowerCase() === 'exit') {
        console.log('Goodbye!');
        rl.close();
        process.exit(0);
      }

      if (message) {
        try {
          await chat(message, availableTools);
        } catch (error) {
          console.error('Error:', error.message);
        }
      }

      askQuestion();
    });
  };

  askQuestion();
}

main().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
