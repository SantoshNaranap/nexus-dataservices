# Integration Example: Adding S3 to Your Bot Training App

This guide shows you **exactly** how to add S3 as a data source to your existing bot training application.

## Scenario

You have an existing application where users can:
1. Select a data source (Website, Flat Files)
2. Configure that data source
3. Train a bot on the data
4. Deploy the bot to a website

Now you want to add **S3 Buckets** as a new data source option.

---

## Step 1: Start the S3 MCP Service

```bash
# In a new terminal
cd s3-mcp-service
npm install
cp .env.example .env
# Edit .env with your AWS credentials
npm start
```

Service will run on `http://localhost:3001`

---

## Step 2: Add S3 Option to Your UI

### HTML (Frontend)

```html
<!-- Your existing data source selector -->
<select id="dataSourceType">
  <option value="website">Website Scraping</option>
  <option value="file">Upload Files</option>
  <option value="s3">Amazon S3 Bucket</option> <!-- NEW -->
</select>

<!-- S3-specific configuration form (shown when S3 is selected) -->
<div id="s3Config" style="display: none;">
  <h3>Configure S3 Data Source</h3>

  <input type="text" id="s3AccessKey" placeholder="AWS Access Key ID">
  <input type="password" id="s3SecretKey" placeholder="AWS Secret Access Key">
  <input type="text" id="s3Region" value="us-east-1" placeholder="Region">

  <button onclick="connectS3()">Connect to S3</button>

  <!-- After connection, show bucket selector -->
  <div id="s3BucketSelector" style="display: none;">
    <select id="s3BucketList"></select>

    <input type="text" id="s3Folder" placeholder="Folder path (optional)">

    <label>
      <input type="checkbox" value=".txt" checked> Text Files
    </label>
    <label>
      <input type="checkbox" value=".md"> Markdown Files
    </label>
    <label>
      <input type="checkbox" value=".pdf"> PDF Files
    </label>

    <input type="number" id="s3MaxFiles" value="100" placeholder="Max files">

    <button onclick="ingestFromS3()">Ingest Training Data</button>
  </div>
</div>
```

### JavaScript (Frontend)

```javascript
// When data source type changes
document.getElementById('dataSourceType').addEventListener('change', (e) => {
  // Hide all config forms
  document.getElementById('websiteConfig').style.display = 'none';
  document.getElementById('fileConfig').style.display = 'none';
  document.getElementById('s3Config').style.display = 'none';

  // Show selected config
  if (e.target.value === 's3') {
    document.getElementById('s3Config').style.display = 'block';
  }
  // ... handle other types
});

// Connect to S3
async function connectS3() {
  const accessKey = document.getElementById('s3AccessKey').value;
  const secretKey = document.getElementById('s3SecretKey').value;
  const region = document.getElementById('s3Region').value;

  try {
    // Configure S3 credentials
    const response = await fetch('http://localhost:3001/api/configure', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        accessKeyId: accessKey,
        secretAccessKey: secretKey,
        region: region
      })
    });

    const result = await response.json();

    if (result.success) {
      // Load buckets
      await loadS3Buckets();
      document.getElementById('s3BucketSelector').style.display = 'block';
      showNotification('Connected to S3 successfully!');
    } else {
      showError('Failed to connect: ' + result.error);
    }
  } catch (error) {
    showError('Connection error: ' + error.message);
  }
}

// Load available buckets
async function loadS3Buckets() {
  const response = await fetch('http://localhost:3001/api/buckets');
  const data = await response.json();

  if (data.success) {
    const select = document.getElementById('s3BucketList');
    select.innerHTML = '';

    data.buckets.forEach(bucket => {
      const option = document.createElement('option');
      option.value = bucket.name;
      option.textContent = `${bucket.name} (${bucket.creationDate})`;
      select.appendChild(option);
    });
  }
}

// Ingest training data from S3
async function ingestFromS3() {
  const bucket = document.getElementById('s3BucketList').value;
  const folder = document.getElementById('s3Folder').value;
  const maxFiles = document.getElementById('s3MaxFiles').value;

  // Get selected file types
  const fileTypes = Array.from(
    document.querySelectorAll('#s3Config input[type="checkbox"]:checked')
  ).map(cb => cb.value);

  try {
    showProgress('Ingesting files from S3...');

    const response = await fetch(`http://localhost:3001/api/buckets/${bucket}/ingest`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fileTypes: fileTypes,
        prefix: folder,
        maxFiles: parseInt(maxFiles)
      })
    });

    const result = await response.json();

    if (result.success) {
      // Process training data - THIS IS WHERE YOU INTEGRATE WITH YOUR EXISTING TRAINING LOGIC
      processTrainingData(result.trainingData);

      showSuccess(`Successfully ingested ${result.filesSuccessful} files from S3!`);
    } else {
      showError('Ingestion failed: ' + result.error);
    }
  } catch (error) {
    showError('Error: ' + error.message);
  }
}

// Process training data (integrate with your existing bot training logic)
function processTrainingData(trainingData) {
  // trainingData is an array of { source, content }

  trainingData.forEach(file => {
    // YOUR EXISTING CODE TO ADD TRAINING DATA
    // For example:
    addDocumentToBot({
      source: file.source,
      content: file.content,
      sourceType: 's3',
      metadata: {
        addedAt: new Date(),
        bucket: file.source.split('/')[2], // Extract bucket name
        key: file.source.split('/').slice(3).join('/') // Extract file path
      }
    });
  });

  // Update UI to show added documents
  updateTrainingDataDisplay();

  // Enable bot training/deployment buttons
  enableBotTraining();
}
```

---

## Step 3: Backend Integration (If You Have a Backend)

### Node.js/Express Example

```javascript
// In your existing backend server

import fetch from 'node-fetch';

// Add S3 data source endpoint
app.post('/api/bot/:botId/add-s3-source', async (req, res) => {
  try {
    const { botId } = req.params;
    const { bucket, folder, fileTypes, maxFiles, s3Credentials } = req.body;

    // Configure S3 service if credentials provided
    if (s3Credentials) {
      await fetch('http://localhost:3001/api/configure', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(s3Credentials)
      });
    }

    // Ingest training data
    const ingestResponse = await fetch(`http://localhost:3001/api/buckets/${bucket}/ingest`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fileTypes,
        prefix: folder,
        maxFiles
      })
    });

    const trainingData = await ingestResponse.json();

    if (trainingData.success) {
      // Save to your database
      await db.bots.update(botId, {
        $push: {
          dataSources: {
            type: 's3',
            bucket: bucket,
            folder: folder,
            filesCount: trainingData.filesSuccessful,
            addedAt: new Date()
          },
          trainingDocuments: trainingData.trainingData.map(file => ({
            source: file.source,
            content: file.content,
            addedAt: new Date()
          }))
        }
      });

      // Trigger bot retraining
      await retrainBot(botId);

      res.json({
        success: true,
        message: `Added ${trainingData.filesSuccessful} documents from S3`,
        documentsAdded: trainingData.filesSuccessful
      });
    } else {
      throw new Error(trainingData.error);
    }
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});
```

---

## Step 4: Update Your Database Schema

Add S3 support to your bot configuration:

```javascript
// Example MongoDB schema
{
  botId: "bot_123",
  name: "Customer Support Bot",
  dataSources: [
    {
      type: "website",
      url: "https://example.com",
      addedAt: "2024-01-15T10:30:00Z"
    },
    {
      type: "s3",  // NEW
      bucket: "my-knowledge-base",
      folder: "support-docs/",
      filesCount: 45,
      addedAt: "2024-01-20T15:00:00Z"
    }
  ],
  trainingDocuments: [
    {
      source: "s3://my-knowledge-base/support-docs/faq.txt",
      content: "Q: How do I...?",
      addedAt: "2024-01-20T15:00:00Z"
    }
    // ... more documents
  ],
  deployedAt: "2024-01-20T16:00:00Z",
  websiteUrl: "https://example.com/chatbot"
}
```

---

## Step 5: Test the Integration

```javascript
// Test script
async function testS3Integration() {
  // 1. Configure S3
  const configResponse = await fetch('http://localhost:3001/api/configure', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      accessKeyId: 'YOUR_KEY',
      secretAccessKey: 'YOUR_SECRET',
      region: 'us-east-1'
    })
  });
  console.log('1. Configured:', await configResponse.json());

  // 2. List buckets
  const bucketsResponse = await fetch('http://localhost:3001/api/buckets');
  const buckets = await bucketsResponse.json();
  console.log('2. Buckets:', buckets.count);

  // 3. Ingest data
  const ingestResponse = await fetch('http://localhost:3001/api/buckets/my-bucket/ingest', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fileTypes: ['.txt', '.md'],
      maxFiles: 10
    })
  });
  const trainingData = await ingestResponse.json();
  console.log('3. Ingested:', trainingData.filesSuccessful, 'files');
  console.log('4. Training data ready:', trainingData.trainingData.length, 'documents');
}

testS3Integration();
```

---

## Complete Flow Diagram

```
User Action                     Your App                    S3 MCP Service          AWS S3
─────────────────────────────────────────────────────────────────────────────────────────
1. Select "S3 Bucket"    →
                                Show S3 config form
2. Enter credentials     →
                                POST /api/configure     →
                                                            Configure S3 client  →  Validate
                                ← Success
                                Show bucket selector
3. Select bucket         →
                                GET /api/buckets        →
                                                            List buckets         →  Fetch
                                ← Bucket list
                                Display buckets
4. Select options        →
5. Click "Ingest"        →
                                POST /api/buckets/      →
                                  .../ingest
                                                            Read files           →  Download
                                ← Training data
                                Process documents
                                Train bot
                                ← Success message
```

---

## Summary

To add S3 as a data source to your bot training app:

1. **Run** the S3 MCP Service (`npm start` in `s3-mcp-service/`)
2. **Add** S3 option to your data source dropdown
3. **Create** S3 configuration form in your UI
4. **Call** the service API endpoints:
   - `/api/configure` - Set credentials
   - `/api/buckets` - List buckets
   - `/api/buckets/:name/ingest` - Get training data
5. **Process** the returned `trainingData` array with your existing bot training logic
6. **Save** the data source info to your database
7. **Deploy** the trained bot

That's it! S3 is now integrated as a data source! 🎉
