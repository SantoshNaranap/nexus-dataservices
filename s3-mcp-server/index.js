#!/usr/bin/env node

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import { S3Client, ListBucketsCommand, ListObjectsV2Command, GetObjectCommand } from '@aws-sdk/client-s3';

// S3 Client configuration
const s3Client = new S3Client({
  region: process.env.AWS_REGION || 'us-east-1',
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID || '',
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || '',
  },
});

// Create MCP server
const server = new Server(
  {
    name: 's3-mcp-server',
    version: '1.0.0',
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

// List available tools
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: 'list_s3_buckets',
        description: 'List all S3 buckets in your AWS account',
        inputSchema: {
          type: 'object',
          properties: {},
        },
      },
      {
        name: 'list_s3_objects',
        description: 'List objects (files) in a specific S3 bucket',
        inputSchema: {
          type: 'object',
          properties: {
            bucket: {
              type: 'string',
              description: 'The name of the S3 bucket',
            },
            prefix: {
              type: 'string',
              description: 'Optional prefix to filter objects (like a folder path)',
            },
          },
          required: ['bucket'],
        },
      },
      {
        name: 'read_s3_file',
        description: 'Read the contents of a file from S3. Works best with text files (txt, json, csv, etc.)',
        inputSchema: {
          type: 'object',
          properties: {
            bucket: {
              type: 'string',
              description: 'The name of the S3 bucket',
            },
            key: {
              type: 'string',
              description: 'The key (path) of the file in the bucket',
            },
          },
          required: ['bucket', 'key'],
        },
      },
      {
        name: 'search_s3_files',
        description: 'Search for files in S3 by name pattern',
        inputSchema: {
          type: 'object',
          properties: {
            bucket: {
              type: 'string',
              description: 'The name of the S3 bucket',
            },
            pattern: {
              type: 'string',
              description: 'Search pattern (e.g., ".txt", "report", etc.)',
            },
          },
          required: ['bucket', 'pattern'],
        },
      },
    ],
  };
});

// Handle tool calls
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    switch (name) {
      case 'list_s3_buckets': {
        const command = new ListBucketsCommand({});
        const response = await s3Client.send(command);
        const buckets = response.Buckets.map(b => ({
          name: b.Name,
          creationDate: b.CreationDate,
        }));
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(buckets, null, 2),
            },
          ],
        };
      }

      case 'list_s3_objects': {
        const { bucket, prefix } = args;
        const command = new ListObjectsV2Command({
          Bucket: bucket,
          Prefix: prefix || '',
        });
        const response = await s3Client.send(command);
        const objects = (response.Contents || []).map(obj => ({
          key: obj.Key,
          size: obj.Size,
          lastModified: obj.LastModified,
        }));
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(objects, null, 2),
            },
          ],
        };
      }

      case 'read_s3_file': {
        const { bucket, key } = args;
        const command = new GetObjectCommand({
          Bucket: bucket,
          Key: key,
        });
        const response = await s3Client.send(command);
        const content = await response.Body.transformToString();

        // Limit content size to prevent overwhelming Claude
        const maxLength = 10000;
        const truncated = content.length > maxLength;
        const displayContent = truncated ? content.substring(0, maxLength) : content;

        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify({
                bucket,
                key,
                contentType: response.ContentType,
                size: response.ContentLength,
                truncated,
                content: displayContent,
                message: truncated ? `Content truncated to ${maxLength} characters` : undefined,
              }, null, 2),
            },
          ],
        };
      }

      case 'search_s3_files': {
        const { bucket, pattern } = args;
        const command = new ListObjectsV2Command({
          Bucket: bucket,
        });
        const response = await s3Client.send(command);
        const matchingFiles = (response.Contents || [])
          .filter(obj => obj.Key.toLowerCase().includes(pattern.toLowerCase()))
          .map(obj => ({
            key: obj.Key,
            size: obj.Size,
            lastModified: obj.LastModified,
          }));
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(matchingFiles, null, 2),
            },
          ],
        };
      }

      default:
        throw new Error(`Unknown tool: ${name}`);
    }
  } catch (error) {
    return {
      content: [
        {
          type: 'text',
          text: `Error: ${error.message}`,
        },
      ],
      isError: true,
    };
  }
});

// Start the server
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('S3 MCP server running on stdio');
}

main().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
