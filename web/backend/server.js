import express from 'express';
import cors from 'cors';
import Anthropic from '@anthropic-ai/sdk';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import * as dotenv from 'dotenv';
import { readFileSync } from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Load environment variables
const envPath = join(__dirname, '../../.env');
const envConfig = dotenv.parse(readFileSync(envPath));
Object.assign(process.env, envConfig);

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(join(__dirname, '../frontend')));

// Initialize Anthropic client
const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

// MCP clients for multiple data sources
const mcpClients = {};
const toolToClientMap = {};
let availableTools = [];

// Store S3 credentials in memory (can be updated via API)
let s3Credentials = {
  accessKeyId: process.env.AWS_ACCESS_KEY_ID || '',
  secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || '',
  region: process.env.AWS_REGION || 'us-east-1'
};

// Initialize multiple MCP connections
async function initMCP() {
  console.log('🔄 Initializing MCP servers...\n');

  // MySQL MCP Server
  try {
    const mysqlClient = new Client(
      {
        name: 'mysql-mcp-client',
        version: '1.0.0',
      },
      {
        capabilities: {},
      }
    );

    const mysqlTransport = new StdioClientTransport({
      command: 'node',
      args: [join(__dirname, '../../mcp-server/index.js')],
      env: {
        ...process.env,
        DB_HOST: process.env.DB_HOST,
        DB_PORT: process.env.DB_PORT,
        DB_USER: process.env.DB_USER,
        DB_PASSWORD: process.env.DB_PASSWORD,
        DB_NAME: process.env.DB_NAME,
      },
    });

    await mysqlClient.connect(mysqlTransport);
    mcpClients['mysql'] = mysqlClient;

    const mysqlTools = await mysqlClient.listTools();
    mysqlTools.tools.forEach(tool => {
      toolToClientMap[tool.name] = 'mysql';
      availableTools.push({
        ...tool,
        source: 'MySQL Database'
      });
    });

    console.log('✅ MySQL MCP Server connected');
    console.log('   Tools:', mysqlTools.tools.map(t => t.name).join(', '));
  } catch (error) {
    console.error('❌ MySQL MCP Server failed:', error.message);
  }

  // S3 MCP Server
  await initS3Client();

  console.log(`\n📊 Total tools available: ${availableTools.length}`);
  console.log('   Sources: MySQL, S3\n');
}

// Initialize S3 MCP Client (can be called to reinitialize with new credentials)
async function initS3Client() {
  try {
    // Close existing S3 client if it exists
    if (mcpClients['s3']) {
      try {
        await mcpClients['s3'].close();
        console.log('🔄 Closing existing S3 connection...');
      } catch (err) {
        // Ignore errors when closing
      }

      // Remove S3 tools from available tools
      availableTools = availableTools.filter(tool => {
        const isS3Tool = toolToClientMap[tool.name] === 's3';
        if (isS3Tool) {
          delete toolToClientMap[tool.name];
        }
        return !isS3Tool;
      });
    }

    // Only initialize if we have credentials
    if (!s3Credentials.accessKeyId || !s3Credentials.secretAccessKey) {
      console.log('⚠️  S3 credentials not configured - skipping S3 MCP Server');
      return;
    }

    const s3Client = new Client(
      {
        name: 's3-mcp-client',
        version: '1.0.0',
      },
      {
        capabilities: {},
      }
    );

    const s3Transport = new StdioClientTransport({
      command: 'node',
      args: [join(__dirname, '../../s3-mcp-server/index.js')],
      env: {
        ...process.env,
        AWS_ACCESS_KEY_ID: s3Credentials.accessKeyId,
        AWS_SECRET_ACCESS_KEY: s3Credentials.secretAccessKey,
        AWS_REGION: s3Credentials.region,
      },
    });

    await s3Client.connect(s3Transport);
    mcpClients['s3'] = s3Client;

    const s3Tools = await s3Client.listTools();
    s3Tools.tools.forEach(tool => {
      toolToClientMap[tool.name] = 's3';
      availableTools.push({
        ...tool,
        source: 'Amazon S3'
      });
    });

    console.log('✅ S3 MCP Server connected');
    console.log('   Tools:', s3Tools.tools.map(t => t.name).join(', '));
  } catch (error) {
    console.error('❌ S3 MCP Server failed:', error.message);
  }
}

// Process tool calls - routes to correct MCP client
async function processToolCall(toolName, toolInput) {
  try {
    const clientName = toolToClientMap[toolName];
    if (!clientName) {
      throw new Error(`Unknown tool: ${toolName}`);
    }

    const client = mcpClients[clientName];
    if (!client) {
      throw new Error(`MCP client not available: ${clientName}`);
    }

    console.log(`🔧 Calling ${clientName} tool: ${toolName}`, toolInput);

    const result = await client.callTool({
      name: toolName,
      arguments: toolInput,
    });

    console.log(`✅ [${clientName}] Tool result length:`, result.content[0].text.length, 'characters');
    console.log(`📊 [${clientName}] First 200 chars:`, result.content[0].text.substring(0, 200));

    return {
      content: result.content[0].text,
      source: clientName
    };
  } catch (error) {
    console.error(`❌ Tool error:`, error);
    return {
      content: `Error calling tool: ${error.message}`,
      source: 'error'
    };
  }
}

// Chat endpoint with streaming
app.post('/api/chat', async (req, res) => {
  const startTime = Date.now();

  try {
    const { messages } = req.body;

    if (!messages || !Array.isArray(messages)) {
      return res.status(400).json({ error: 'Messages array is required' });
    }

    // Set up SSE
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    // Format tools for Claude API
    const formattedTools = availableTools.map(tool => ({
      name: tool.name,
      description: tool.description,
      input_schema: tool.inputSchema,
    }));

    let conversationMessages = [...messages];
    let continueLoop = true;
    const toolCalls = [];
    let fullMessage = '';

    // Send MCP flow start event
    res.write(`data: ${JSON.stringify({ type: 'mcp_flow', stage: 'start', message: 'Sending query to Claude...' })}\n\n`);

    while (continueLoop) {
      // Call Claude API with streaming
      const stream = await anthropic.messages.stream({
        model: 'claude-3-haiku-20240307',
        max_tokens: 4096,
        tools: formattedTools,
        messages: conversationMessages,
      });

      let currentResponse = { content: [], stop_reason: null };

      for await (const chunk of stream) {
        if (chunk.type === 'content_block_start') {
          currentResponse.content.push(chunk.content_block);
        } else if (chunk.type === 'content_block_delta') {
          if (chunk.delta.type === 'text_delta') {
            const text = chunk.delta.text;
            fullMessage += text;
            // Send streaming text
            res.write(`data: ${JSON.stringify({ type: 'text', content: text })}\n\n`);
          }
        } else if (chunk.type === 'message_delta') {
          currentResponse.stop_reason = chunk.delta.stop_reason;
        }
      }

      const finalMessage = await stream.finalMessage();

      // Add assistant response to conversation
      conversationMessages.push({
        role: 'assistant',
        content: finalMessage.content,
      });

      // Check if Claude wants to use tools
      if (finalMessage.stop_reason === 'tool_use') {
        const toolResults = [];

        for (const block of finalMessage.content) {
          if (block.type === 'tool_use') {
            // Send MCP tool call event
            res.write(`data: ${JSON.stringify({
              type: 'mcp_tool_call',
              tool: block.name,
              input: block.input,
              stage: 'executing'
            })}\n\n`);

            const toolStartTime = Date.now();
            const result = await processToolCall(block.name, block.input);
            const toolDuration = Date.now() - toolStartTime;

            toolCalls.push({
              name: block.name,
              input: block.input,
              result: result.content.substring(0, 500) + (result.content.length > 500 ? '...' : ''),
              duration: toolDuration,
              source: result.source,
            });

            // Send MCP tool result event
            res.write(`data: ${JSON.stringify({
              type: 'mcp_tool_result',
              tool: block.name,
              duration: toolDuration,
              source: result.source,
              stage: 'complete'
            })}\n\n`);

            toolResults.push({
              type: 'tool_result',
              tool_use_id: block.id,
              content: result.content,
            });
          }
        }

        // Add tool results to conversation
        conversationMessages.push({
          role: 'user',
          content: toolResults,
        });

        // Send MCP processing event
        res.write(`data: ${JSON.stringify({ type: 'mcp_flow', stage: 'processing', message: 'Claude is analyzing results...' })}\n\n`);
      } else {
        continueLoop = false;
      }
    }

    const totalDuration = Date.now() - startTime;

    // Send completion event with timing
    res.write(`data: ${JSON.stringify({
      type: 'complete',
      toolCalls: toolCalls,
      duration: totalDuration
    })}\n\n`);

    res.end();
  } catch (error) {
    console.error('Error:', error);
    res.write(`data: ${JSON.stringify({ type: 'error', error: error.message })}\n\n`);
    res.end();
  }
});

// Health check
app.get('/api/health', (req, res) => {
  const sources = Object.keys(mcpClients);
  res.json({
    status: 'ok',
    mcpConnected: sources.length > 0,
    sources: sources,
    tools: availableTools.map(t => ({
      name: t.name,
      source: t.source
    })),
    totalTools: availableTools.length,
  });
});

// Update S3 credentials
app.post('/api/config/s3', async (req, res) => {
  try {
    const { accessKeyId, secretAccessKey, region } = req.body;

    // Validate inputs
    if (!accessKeyId || !secretAccessKey) {
      return res.status(400).json({
        error: 'Access Key ID and Secret Access Key are required'
      });
    }

    // Update credentials in memory
    s3Credentials = {
      accessKeyId: accessKeyId.trim(),
      secretAccessKey: secretAccessKey.trim(),
      region: region?.trim() || 'us-east-1'
    };

    console.log('\n🔄 Updating S3 credentials...');

    // Reinitialize S3 client with new credentials
    await initS3Client();

    const sources = Object.keys(mcpClients);

    res.json({
      success: true,
      message: 'S3 credentials updated successfully',
      s3Connected: mcpClients['s3'] !== undefined,
      sources: sources,
      totalTools: availableTools.length
    });
  } catch (error) {
    console.error('Error updating S3 credentials:', error);
    res.status(500).json({
      error: 'Failed to update S3 credentials: ' + error.message
    });
  }
});

// Initialize and start server
async function start() {
  try {
    await initMCP();
    app.listen(PORT, () => {
      console.log(`\n🚀 Server running at http://localhost:${PORT}`);
      console.log(`📊 Database: ${process.env.DB_NAME}`);
      console.log(`\nOpen http://localhost:${PORT} in your browser\n`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

start();
