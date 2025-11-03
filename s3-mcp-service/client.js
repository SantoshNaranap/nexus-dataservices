/**
 * S3 MCP Service Client SDK
 * Easy integration with your bot training application
 */

export class S3DataSourceClient {
  constructor(serviceUrl = 'http://localhost:3001') {
    this.baseUrl = serviceUrl;
  }

  /**
   * Configure S3 credentials
   */
  async configure(credentials) {
    const response = await fetch(`${this.baseUrl}/api/configure`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(credentials)
    });
    return await response.json();
  }

  /**
   * List all available S3 buckets
   */
  async listBuckets() {
    const response = await fetch(`${this.baseUrl}/api/buckets`);
    return await response.json();
  }

  /**
   * List files in a specific bucket
   */
  async listFiles(bucketName, options = {}) {
    const params = new URLSearchParams(options);
    const response = await fetch(`${this.baseUrl}/api/buckets/${bucketName}/objects?${params}`);
    return await response.json();
  }

  /**
   * Get content of a specific file
   */
  async getFile(bucketName, fileKey) {
    const response = await fetch(`${this.baseUrl}/api/buckets/${bucketName}/files/${fileKey}`);
    return await response.json();
  }

  /**
   * Search for files by pattern or file type
   */
  async searchFiles(bucketName, options = {}) {
    const params = new URLSearchParams(options);
    const response = await fetch(`${this.baseUrl}/api/buckets/${bucketName}/search?${params}`);
    return await response.json();
  }

  /**
   * Ingest files from S3 for bot training
   * This is the main method you'll use for training your bot
   */
  async ingestForTraining(bucketName, options = {}) {
    const response = await fetch(`${this.baseUrl}/api/buckets/${bucketName}/ingest`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(options)
    });
    return await response.json();
  }

  /**
   * Check service health
   */
  async health() {
    const response = await fetch(`${this.baseUrl}/api/health`);
    return await response.json();
  }
}

// Example usage in your bot training application:
/*
const s3Client = new S3DataSourceClient('http://localhost:3001');

// Configure credentials
await s3Client.configure({
  accessKeyId: 'YOUR_KEY',
  secretAccessKey: 'YOUR_SECRET',
  region: 'us-east-1'
});

// Ingest training data from S3
const trainingData = await s3Client.ingestForTraining('my-data-bucket', {
  fileTypes: ['.txt', '.md', '.pdf'],
  prefix: 'training-docs/',
  maxFiles: 100
});

// Use trainingData.trainingData array to train your bot
trainingData.trainingData.forEach(file => {
  console.log(`Source: ${file.source}`);
  console.log(`Content: ${file.content}`);
  // Pass to your bot training function
});
*/
