FROM node:18-alpine

WORKDIR /app

# Copy package files
COPY mcp-server/package*.json ./mcp-server/
COPY web/backend/package*.json ./web/backend/

# Install dependencies
RUN cd mcp-server && npm install
RUN cd web/backend && npm install

# Copy application files
COPY mcp-server ./mcp-server
COPY web ./web
COPY .env ./.env

# Expose port
EXPOSE 3000

# Start the application
CMD ["node", "web/backend/server.js"]
