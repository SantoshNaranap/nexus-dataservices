# Quick Deploy Guide - Send This Link to knaranapatty@kaaylabs.com

## 🚀 Fastest Way to Deploy (5-10 minutes)

### Option 1: Railway.app (Recommended - Easiest!)

**Cost:** Free tier available, then ~$5/month

**Steps:**

1. **Push code to GitHub** (if not already)
   ```bash
   cd /Users/santoshnaranapatty/claudecodetest/mysql-chat-app
   git init
   git add .
   git commit -m "Multi-source chat app with MCP"
   git branch -M main

   # Create repo on GitHub, then:
   git remote add origin https://github.com/YOUR_USERNAME/mysql-chat-app.git
   git push -u origin main
   ```

2. **Deploy to Railway:**
   - Go to: https://railway.app/
   - Click "Start a New Project"
   - Select "Deploy from GitHub repo"
   - Select your `mysql-chat-app` repository
   - Railway will auto-detect Node.js

3. **Add Environment Variables:**
   - In Railway dashboard, go to Variables tab
   - Add these variables (replace with your actual credentials):
     ```
     ANTHROPIC_API_KEY=your_anthropic_api_key_here
     DB_HOST=your_database_host
     DB_PORT=3306
     DB_USER=your_database_user
     DB_PASSWORD=your_database_password
     DB_NAME=your_database_name
     AWS_ACCESS_KEY_ID=your_aws_access_key
     AWS_SECRET_ACCESS_KEY=your_aws_secret_key
     AWS_REGION=us-east-1
     NODE_VERSION=20
     ```

4. **Configure Build & Start:**
   - Build Command: `cd web/backend && npm install && cd ../../mcp-server && npm install && cd ../s3-mcp-server && npm install`
   - Start Command: `cd web/backend && npm start`
   - Root Directory: `/`

5. **Get Your URL:**
   - Railway will give you a URL like: `https://your-app.up.railway.app`
   - Share this with knaranapatty@kaaylabs.com!

---

### Option 2: Render.com (Also Easy, Free Tier Available)

**Steps:**

1. **Push to GitHub** (same as above)

2. **Deploy to Render:**
   - Go to: https://render.com/
   - Click "New +" → "Web Service"
   - Connect your GitHub repo
   - Configure:
     - Name: `multi-source-chat`
     - Environment: `Node`
     - Build Command: `cd web/backend && npm install && cd ../../mcp-server && npm install && cd ../s3-mcp-server && npm install`
     - Start Command: `cd web/backend && npm start`
     - Plan: Free (or Starter $7/month)

3. **Add Environment Variables** (same as Railway above)

4. **Deploy** - You'll get a URL like: `https://multi-source-chat.onrender.com`

---

### Option 3: AWS Lightsail (More Control)

Follow the complete guide in `AWS-DEPLOYMENT-GUIDE.md`

---

## 📧 How to Send to knaranapatty@kaaylabs.com

Once deployed, send an email like this:

```
To: knaranapatty@kaaylabs.com
Subject: Multi-Source Data Chat App - Ready to Test!

Hi,

I've deployed the Multi-Source Data Chat application with MCP support.

🔗 Live Demo: [YOUR_DEPLOYMENT_URL]

Features:
✅ Chat with MySQL database in natural language
✅ Query S3 buckets and files
✅ Real-time MCP flow visualization
✅ Dynamic S3 credential configuration
✅ Streaming responses

The app can answer questions like:
• "How many tenants are in the database?"
• "What S3 buckets do I have?"
• "List files in my bucket"
• "How many tenants are there and what S3 buckets exist?"

Credentials are already configured. You can also add/update S3
credentials through the UI (click "⚙️ Data Sources Config").

Let me know if you have any questions!
```

---

## 🎯 Quick Testing After Deploy

Once deployed, test these URLs:

1. **Main App:** `https://your-url.com/`
2. **Health Check:** `https://your-url.com/api/health`

Expected health check response:
```json
{
  "status": "ok",
  "mcpConnected": true,
  "sources": ["mysql", "s3"],
  "totalTools": 7
}
```

---

## 🔧 Troubleshooting

### App won't start on Railway/Render:

**Check the logs for:**
- Node.js version issues → Set `NODE_VERSION=20` in env vars
- Missing dependencies → Verify build command ran successfully
- Database connection → Check DB credentials in env vars

### Database won't connect:

- Verify RDS security group allows connections from anywhere (0.0.0.0/0)
- Or add Railway/Render IP ranges to security group

### S3 not working:

- Users can add credentials through the UI after deployment
- Or verify AWS credentials in environment variables

---

## 💰 Estimated Costs

- **Railway:** Free tier (500 hrs/month), then $5/month
- **Render:** Free tier (750 hrs/month), then $7/month
- **AWS Lightsail:** $5/month minimum

**Your existing costs:**
- RDS Database: Already running (~$15-30/month)
- S3: Minimal (cents for small usage)

**Total new cost for deployment:** $0-7/month

---

## 🎁 Alternative: Share Locally with ngrok (Instant!)

If you just want to share it quickly for testing without deploying:

```bash
# Install ngrok
brew install ngrok

# Make sure your app is running locally
# Then in a new terminal:
ngrok http 3000
```

You'll get a URL like: `https://abc123.ngrok.io`

Share that URL - it will work as long as your local server is running!

**Pros:** Instant, free
**Cons:** Only works while your computer is on

---

Choose whichever option works best for you!
