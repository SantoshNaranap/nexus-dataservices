# Deployment Guide

This guide explains how to deploy your MySQL Chat application to various cloud platforms.

## Prerequisites

- Node.js 18+
- MySQL database (accessible from the internet)
- Anthropic API key

## Environment Variables

Set these environment variables on your deployment platform:

```
ANTHROPIC_API_KEY=your_api_key_here
DB_HOST=your_database_host
DB_PORT=3306
DB_USER=your_database_user
DB_PASSWORD=your_database_password
DB_NAME=your_database_name
PORT=3000
```

## Deployment Options

### Option 1: Railway (Recommended)

1. Install Railway CLI:
   ```bash
   npm install -g @railway/cli
   ```

2. Login to Railway:
   ```bash
   railway login
   ```

3. Create a new project:
   ```bash
   cd web/backend
   railway init
   ```

4. Add environment variables in Railway dashboard

5. Deploy:
   ```bash
   railway up
   ```

### Option 2: Render

1. Create a new Web Service on [Render](https://render.com)

2. Connect your GitHub repository

3. Configure:
   - **Build Command**: `cd web/backend && npm install`
   - **Start Command**: `cd web/backend && npm start`
   - **Environment**: Node

4. Add environment variables in Render dashboard

5. Deploy!

### Option 3: Heroku

1. Create a new Heroku app:
   ```bash
   heroku create your-app-name
   ```

2. Set environment variables:
   ```bash
   heroku config:set ANTHROPIC_API_KEY=your_key
   heroku config:set DB_HOST=your_host
   heroku config:set DB_PORT=3306
   heroku config:set DB_USER=your_user
   heroku config:set DB_PASSWORD=your_password
   heroku config:set DB_NAME=your_database
   ```

3. Deploy:
   ```bash
   git push heroku main
   ```

### Option 4: DigitalOcean App Platform

1. Create a new App on [DigitalOcean](https://cloud.digitalocean.com/apps)

2. Connect your GitHub repository

3. Configure:
   - **Source Directory**: `web/backend`
   - **Build Command**: `npm install`
   - **Run Command**: `npm start`

4. Add environment variables

5. Deploy!

### Option 5: Vercel (Serverless)

**Note**: Vercel requires adapting the code for serverless functions.

1. Install Vercel CLI:
   ```bash
   npm install -g vercel
   ```

2. Deploy:
   ```bash
   cd web
   vercel
   ```

3. Add environment variables in Vercel dashboard

## Testing Your Deployment

After deployment, visit your app URL and:

1. Check that the status indicator shows "Connected"
2. Ask a test question like "What tables are in the database?"
3. Verify streaming works and MCP visualization appears
4. Check the response timer

## Troubleshooting

### Database Connection Errors

- Ensure your database allows connections from your deployment server's IP
- Check that all environment variables are set correctly
- Verify database credentials

### MCP Server Not Starting

- Check that all npm packages are installed
- Verify the MCP server path is correct
- Check server logs for errors

### Slow Responses

- Consider upgrading to a faster Claude model (though it costs more)
- Check your database query performance
- Ensure your deployment has sufficient resources

## Sharing Your App

Once deployed, you can share your app URL with anyone! They can:

- Chat with your database in natural language
- See how MCP enables the interaction
- View response times and tool calls

## Security Considerations

- **Never commit `.env` file to Git**
- Use environment variables for all secrets
- Consider adding authentication for production use
- Limit database user permissions to read-only if possible
- Use HTTPS in production

## Cost Estimation

### Claude API Costs
- **Haiku**: ~$0.25 per million input tokens, $1.25 per million output tokens
- **Sonnet**: ~$3 per million input tokens, $15 per million output tokens
- **Opus**: ~$15 per million input tokens, $75 per million output tokens

A typical database query uses 200-500 tokens, so:
- Haiku: ~$0.0005 per query
- Sonnet: ~$0.002 per query
- Opus: ~$0.01 per query

### Hosting Costs
- **Railway**: Free tier available, then ~$5-20/month
- **Render**: Free tier available, then ~$7+/month
- **Heroku**: ~$7+/month
- **DigitalOcean**: ~$5+/month

## Next Steps

1. Add authentication (JWT, OAuth, etc.)
2. Implement rate limiting
3. Add query caching
4. Create user-specific database connections
5. Add analytics and monitoring
