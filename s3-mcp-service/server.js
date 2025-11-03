import express from 'express';
import cors from 'cors';
import { S3Client, ListBucketsCommand, ListObjectsV2Command, GetObjectCommand } from '@aws-sdk/client-s3';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());

// S3 Client (can be reconfigured via API)
let s3Config = {
  region: process.env.AWS_REGION || 'us-east-1',
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID || '',
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || '',
  },
};

let s3Client = new S3Client(s3Config);

// ======================
// REST API ENDPOINTS
// ======================

/**
 * Configure S3 credentials dynamically
 * POST /api/configure
 */
app.post('/api/configure', async (req, res) => {
  try {
    const { accessKeyId, secretAccessKey, region } = req.body;

    if (!accessKeyId || !secretAccessKey) {
      return res.status(400).json({
        success: false,
        error: 'Access Key ID and Secret Access Key are required'
      });
    }

    s3Config = {
      region: region || 'us-east-1',
      credentials: {
        accessKeyId,
        secretAccessKey,
      },
    };

    s3Client = new S3Client(s3Config);

    // Test the connection
    const command = new ListBucketsCommand({});
    await s3Client.send(command);

    res.json({
      success: true,
      message: 'S3 credentials configured successfully',
      region: s3Config.region
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * List all S3 buckets
 * GET /api/buckets
 */
app.get('/api/buckets', async (req, res) => {
  try {
    const command = new ListBucketsCommand({});
    const response = await s3Client.send(command);

    const buckets = response.Buckets.map(b => ({
      name: b.Name,
      creationDate: b.CreationDate,
    }));

    res.json({
      success: true,
      count: buckets.length,
      buckets
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * List objects in a bucket
 * GET /api/buckets/:bucketName/objects
 * Query params: prefix (optional folder path), maxKeys (limit results)
 */
app.get('/api/buckets/:bucketName/objects', async (req, res) => {
  try {
    const { bucketName } = req.params;
    const { prefix, maxKeys } = req.query;

    const command = new ListObjectsV2Command({
      Bucket: bucketName,
      Prefix: prefix || '',
      MaxKeys: maxKeys ? parseInt(maxKeys) : 1000
    });

    const response = await s3Client.send(command);

    const objects = (response.Contents || []).map(obj => ({
      key: obj.Key,
      size: obj.Size,
      lastModified: obj.LastModified,
      etag: obj.ETag,
    }));

    res.json({
      success: true,
      bucket: bucketName,
      count: objects.length,
      isTruncated: response.IsTruncated,
      objects
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Get file content from S3
 * GET /api/buckets/:bucketName/files/:fileKey
 * Returns file content as text or JSON based on file type
 */
app.get('/api/buckets/:bucketName/files/*', async (req, res) => {
  try {
    const { bucketName } = req.params;
    const fileKey = req.params[0]; // Everything after /files/

    const command = new GetObjectCommand({
      Bucket: bucketName,
      Key: fileKey,
    });

    const response = await s3Client.send(command);
    const content = await response.Body.transformToString();

    res.json({
      success: true,
      bucket: bucketName,
      key: fileKey,
      contentType: response.ContentType,
      size: response.ContentLength,
      lastModified: response.LastModified,
      content: content
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Search for files in a bucket by pattern
 * GET /api/buckets/:bucketName/search
 * Query params: pattern (search term), fileType (e.g., .txt, .pdf)
 */
app.get('/api/buckets/:bucketName/search', async (req, res) => {
  try {
    const { bucketName } = req.params;
    const { pattern, fileType } = req.query;

    const command = new ListObjectsV2Command({
      Bucket: bucketName,
    });

    const response = await s3Client.send(command);

    let objects = response.Contents || [];

    // Filter by pattern if provided
    if (pattern) {
      objects = objects.filter(obj =>
        obj.Key.toLowerCase().includes(pattern.toLowerCase())
      );
    }

    // Filter by file type if provided
    if (fileType) {
      const ext = fileType.startsWith('.') ? fileType : `.${fileType}`;
      objects = objects.filter(obj => obj.Key.endsWith(ext));
    }

    const results = objects.map(obj => ({
      key: obj.Key,
      size: obj.Size,
      lastModified: obj.LastModified,
    }));

    res.json({
      success: true,
      bucket: bucketName,
      pattern: pattern || 'all',
      fileType: fileType || 'all',
      count: results.length,
      results
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Ingest all text files from a bucket for bot training
 * POST /api/buckets/:bucketName/ingest
 * Body: { fileTypes: ['.txt', '.md', '.pdf'], prefix: 'folder/' }
 * Returns all file contents concatenated for training
 */
app.post('/api/buckets/:bucketName/ingest', async (req, res) => {
  try {
    const { bucketName } = req.params;
    const { fileTypes, prefix, maxFiles } = req.body;

    // List all objects
    const listCommand = new ListObjectsV2Command({
      Bucket: bucketName,
      Prefix: prefix || '',
    });

    const listResponse = await s3Client.send(listCommand);
    let objects = listResponse.Contents || [];

    // Filter by file types if specified
    if (fileTypes && Array.isArray(fileTypes)) {
      objects = objects.filter(obj =>
        fileTypes.some(type => obj.Key.endsWith(type))
      );
    }

    // Limit number of files if specified
    if (maxFiles) {
      objects = objects.slice(0, parseInt(maxFiles));
    }

    // Fetch content of all files
    const filesData = [];
    for (const obj of objects) {
      try {
        const getCommand = new GetObjectCommand({
          Bucket: bucketName,
          Key: obj.Key,
        });
        const fileResponse = await s3Client.send(getCommand);
        const content = await fileResponse.Body.transformToString();

        filesData.push({
          key: obj.Key,
          size: obj.Size,
          content: content,
          success: true
        });
      } catch (error) {
        filesData.push({
          key: obj.Key,
          error: error.message,
          success: false
        });
      }
    }

    // Create training data payload
    const trainingData = filesData
      .filter(f => f.success)
      .map(f => ({
        source: `s3://${bucketName}/${f.key}`,
        content: f.content
      }));

    res.json({
      success: true,
      bucket: bucketName,
      filesProcessed: filesData.length,
      filesSuccessful: trainingData.length,
      filesFailed: filesData.filter(f => !f.success).length,
      trainingData,
      files: filesData
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Health check
 * GET /api/health
 */
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    service: 's3-mcp-service',
    version: '1.0.0',
    configured: !!(s3Config.credentials.accessKeyId && s3Config.credentials.secretAccessKey),
    region: s3Config.region
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`\n🚀 S3 MCP Service running on port ${PORT}`);
  console.log(`📊 Region: ${s3Config.region}`);
  console.log(`✅ Configured: ${!!(s3Config.credentials.accessKeyId)}\n`);
  console.log(`API Endpoints:`);
  console.log(`  POST   /api/configure              - Configure S3 credentials`);
  console.log(`  GET    /api/buckets                - List all buckets`);
  console.log(`  GET    /api/buckets/:name/objects  - List objects in bucket`);
  console.log(`  GET    /api/buckets/:name/files/*  - Get file content`);
  console.log(`  GET    /api/buckets/:name/search   - Search files`);
  console.log(`  POST   /api/buckets/:name/ingest   - Ingest files for training`);
  console.log(`  GET    /api/health                 - Health check\n`);
});
