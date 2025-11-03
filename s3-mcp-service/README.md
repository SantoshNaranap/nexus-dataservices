# S3 MCP Data Source Service

A standalone microservice that provides S3 bucket access as a data source for bot training applications. Built on the Model Context Protocol (MCP) architecture.

## 🎯 What This Service Does

This service allows you to:
- **Connect to S3 buckets** as a data source for your bot training
- **Ingest training data** from files stored in S3
- **Search and filter** files by type, pattern, or folder
- **Dynamically configure** credentials without restarting
- **Integrate easily** into any existing application

## 🚀 Quick Start

### 1. Install Dependencies

```bash
cd s3-mcp-service
npm install
```

### 2. Configure Environment

Create a `.env` file:

```env
# AWS S3 Credentials
AWS_ACCESS_KEY_ID=your_access_key_here
AWS_SECRET_ACCESS_KEY=your_secret_key_here
AWS_REGION=us-east-1

# Service Port
PORT=3001
```

### 3. Start the Service

```bash
npm start
```

The service will run on `http://localhost:3001`

---

## 📡 API Endpoints

### Configure S3 Credentials

**POST** `/api/configure`

Configure or update S3 credentials dynamically.

```bash
curl -X POST http://localhost:3001/api/configure \
  -H "Content-Type: application/json" \
  -d '{
    "accessKeyId": "AKIAIOSFODNN7EXAMPLE",
    "secretAccessKey": "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY",
    "region": "us-east-1"
  }'
```

**Response:**
```json
{
  "success": true,
  "message": "S3 credentials configured successfully",
  "region": "us-east-1"
}
```

---

### List All Buckets

**GET** `/api/buckets`

Get all available S3 buckets.

```bash
curl http://localhost:3001/api/buckets
```

**Response:**
```json
{
  "success": true,
  "count": 3,
  "buckets": [
    {
      "name": "my-training-data",
      "creationDate": "2024-01-15T10:30:00.000Z"
    }
  ]
}
```

---

### List Files in a Bucket

**GET** `/api/buckets/:bucketName/objects`

Query parameters:
- `prefix` (optional) - Filter by folder path
- `maxKeys` (optional) - Limit number of results

```bash
curl "http://localhost:3001/api/buckets/my-data-bucket/objects?prefix=docs/&maxKeys=10"
```

**Response:**
```json
{
  "success": true,
  "bucket": "my-data-bucket",
  "count": 5,
  "objects": [
    {
      "key": "docs/guide.txt",
      "size": 1024,
      "lastModified": "2024-01-20T15:30:00.000Z"
    }
  ]
}
```

---

### Get File Content

**GET** `/api/buckets/:bucketName/files/*`

```bash
curl http://localhost:3001/api/buckets/my-data-bucket/files/docs/guide.txt
```

**Response:**
```json
{
  "success": true,
  "bucket": "my-data-bucket",
  "key": "docs/guide.txt",
  "contentType": "text/plain",
  "size": 1024,
  "content": "This is the file content..."
}
```

---

### Search Files

**GET** `/api/buckets/:bucketName/search`

Query parameters:
- `pattern` - Search term to match in file names
- `fileType` - Filter by extension (e.g., `.txt`, `.pdf`)

```bash
curl "http://localhost:3001/api/buckets/my-data-bucket/search?pattern=guide&fileType=.txt"
```

**Response:**
```json
{
  "success": true,
  "bucket": "my-data-bucket",
  "pattern": "guide",
  "fileType": ".txt",
  "count": 2,
  "results": [
    {
      "key": "user-guide.txt",
      "size": 2048,
      "lastModified": "2024-01-20T15:30:00.000Z"
    }
  ]
}
```

---

### **Ingest Files for Bot Training** ⭐ (Main Feature)

**POST** `/api/buckets/:bucketName/ingest`

This is the primary endpoint for integrating S3 as a data source in your bot training application.

**Body Parameters:**
- `fileTypes` (array) - File extensions to include (e.g., `[".txt", ".md", ".pdf"]`)
- `prefix` (string, optional) - Folder path to limit search
- `maxFiles` (number, optional) - Maximum number of files to process

```bash
curl -X POST http://localhost:3001/api/buckets/my-data-bucket/ingest \
  -H "Content-Type: application/json" \
  -d '{
    "fileTypes": [".txt", ".md"],
    "prefix": "training-docs/",
    "maxFiles": 50
  }'
```

**Response:**
```json
{
  "success": true,
  "bucket": "my-data-bucket",
  "filesProcessed": 10,
  "filesSuccessful": 10,
  "filesFailed": 0,
  "trainingData": [
    {
      "source": "s3://my-data-bucket/training-docs/guide.txt",
      "content": "Content of the file..."
    }
  ],
  "files": [
    {
      "key": "training-docs/guide.txt",
      "size": 1024,
      "content": "...",
      "success": true
    }
  ]
}
```

---

## 🔌 Integration with Your Bot Training App

### Option 1: Direct API Calls

```javascript
// In your bot training application

async function addS3DataSource(bucketName, options = {}) {
  const response = await fetch('http://localhost:3001/api/buckets/' + bucketName + '/ingest', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fileTypes: ['.txt', '.md', '.pdf'],
      prefix: options.folder || '',
      maxFiles: options.maxFiles || 100
    })
  });

  const data = await response.json();

  if (data.success) {
    // Process training data
    data.trainingData.forEach(file => {
      // Add to your bot's training dataset
      addTrainingDocument({
        source: file.source,
        content: file.content,
        sourceType: 's3'
      });
    });

    return {
      success: true,
      documentsAdded: data.filesSuccessful
    };
  }

  throw new Error(data.error);
}

// Usage in your app
const result = await addS3DataSource('my-training-bucket', {
  folder: 'training-docs/',
  maxFiles: 50
});

console.log(`Added ${result.documentsAdded} documents from S3`);
```

### Option 2: Using the Client SDK

```javascript
import { S3DataSourceClient } from './s3-mcp-service/client.js';

const s3Client = new S3DataSourceClient('http://localhost:3001');

// Configure S3 credentials (if not set in .env)
await s3Client.configure({
  accessKeyId: process.env.AWS_ACCESS_KEY_ID,
  secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  region: 'us-east-1'
});

// Ingest training data
const trainingData = await s3Client.ingestForTraining('my-data-bucket', {
  fileTypes: ['.txt', '.md', '.pdf'],
  prefix: 'training-docs/',
  maxFiles: 100
});

// Process each file for bot training
trainingData.trainingData.forEach(file => {
  // Pass to your bot training function
  trainBot({
    source: file.source,
    content: file.content
  });
});
```

---

## 🎨 Example: Add S3 to Your Existing Data Source UI

```javascript
// In your existing bot training application

class DataSourceManager {
  constructor() {
    this.dataSources = {
      'website': this.scrapeWebsite,
      'file': this.uploadFile,
      's3': this.connectToS3  // NEW!
    };
  }

  async connectToS3(config) {
    const s3Client = new S3DataSourceClient('http://localhost:3001');

    // Configure credentials from user input
    await s3Client.configure({
      accessKeyId: config.accessKey,
      secretAccessKey: config.secretKey,
      region: config.region || 'us-east-1'
    });

    // Let user select bucket
    const buckets = await s3Client.listBuckets();

    // User selects bucket and options
    const result = await s3Client.ingestForTraining(config.selectedBucket, {
      fileTypes: config.fileTypes || ['.txt', '.md'],
      prefix: config.folder || '',
      maxFiles: config.maxFiles || 100
    });

    // Add to training dataset
    result.trainingData.forEach(file => {
      this.addToTrainingData({
        source: file.source,
        content: file.content,
        type: 's3'
      });
    });

    return {
      success: true,
      files: result.filesSuccessful,
      message: `Successfully added ${result.filesSuccessful} documents from S3`
    };
  }
}
```

---

## 🏗️ Architecture

```
Your Bot Training App
        ↓
   [REST API calls]
        ↓
S3 MCP Service (Port 3001)
        ↓
   [AWS SDK S3]
        ↓
Amazon S3 Buckets
```

---

## 📦 Deployment Options

### Option 1: Run as Separate Service

```bash
# Terminal 1 - S3 MCP Service
cd s3-mcp-service
npm start

# Terminal 2 - Your Bot Training App
cd your-bot-app
npm start
```

### Option 2: Docker

Create `Dockerfile`:

```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
EXPOSE 3001
CMD ["npm", "start"]
```

Run:
```bash
docker build -t s3-mcp-service .
docker run -p 3001:3001 \
  -e AWS_ACCESS_KEY_ID=your_key \
  -e AWS_SECRET_ACCESS_KEY=your_secret \
  -e AWS_REGION=us-east-1 \
  s3-mcp-service
```

### Option 3: Deploy to Production

Deploy to Railway, Render, or AWS:
- Use environment variables for credentials
- Set PORT environment variable
- Ensure your bot training app can reach the service URL

---

## 🔒 Security Best Practices

1. **Never commit credentials** to Git
2. **Use environment variables** for all secrets
3. **Validate input** in your bot training app before sending to service
4. **Use HTTPS** in production
5. **Implement rate limiting** if exposing publicly
6. **Use IAM roles** instead of access keys when possible

---

## 🧪 Testing the Service

```bash
# Health check
curl http://localhost:3001/api/health

# Configure credentials
curl -X POST http://localhost:3001/api/configure \
  -H "Content-Type: application/json" \
  -d '{"accessKeyId":"...","secretAccessKey":"...","region":"us-east-1"}'

# List buckets
curl http://localhost:3001/api/buckets

# Ingest training data
curl -X POST http://localhost:3001/api/buckets/your-bucket/ingest \
  -H "Content-Type: application/json" \
  -d '{"fileTypes":[".txt",".md"],"maxFiles":10}'
```

---

## 📊 Typical Use Case Flow

1. **User creates a bot** in your application
2. **User selects "S3" as data source** from dropdown
3. **User enters S3 credentials** (or uses pre-configured)
4. **Your app calls** `POST /api/configure` to set credentials
5. **Your app calls** `GET /api/buckets` to list available buckets
6. **User selects bucket** and file options
7. **Your app calls** `POST /api/buckets/:name/ingest` to get training data
8. **Your app processes** the returned `trainingData` array
9. **Bot is trained** with S3 content
10. **Bot is deployed** to website

---

## 🆘 Troubleshooting

**Service won't start:**
- Check port 3001 is not in use
- Verify dependencies are installed

**Can't list buckets:**
- Verify AWS credentials are correct
- Check IAM permissions include S3 list/read access
- Confirm region is correct

**Files not ingesting:**
- Check file types match exactly (case-sensitive)
- Verify prefix path includes trailing slash if needed
- Ensure maxFiles isn't set too low

---

## 📚 Additional Resources

- [AWS S3 Documentation](https://docs.aws.amazon.com/s3/)
- [Model Context Protocol](https://modelcontextprotocol.io/)
- [AWS SDK for JavaScript](https://docs.aws.amazon.com/AWSJavaScriptSDK/v3/latest/)

---

**Built with MCP Architecture for seamless data source integration** 🚀
