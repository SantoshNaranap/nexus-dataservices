# AWS Deployment Guide - Multi-Source Chat Application

## Overview

This guide will help you deploy your Multi-Source Chat application to AWS. We'll cover the **easiest** approach using AWS Lightsail (recommended for beginners) and an alternative using EC2.

## What You'll Need

### AWS Resources:
- ✅ **MySQL Database** (You already have this on RDS!)
- ☁️ **S3 Buckets** (Optional, for S3 features)
- 🖥️ **Server Instance** (Lightsail or EC2)
- 🔒 **IAM Credentials** (For S3 access)

### Prerequisites:
- AWS Account
- Your Anthropic API Key
- Your database credentials (you already have these)

---

## Option 1: AWS Lightsail (Recommended - Easiest!)

**Best for:** Beginners, simple deployments, fixed monthly costs

**Cost:** Starting at $3.50/month for a small instance

### Step 1: Create a Lightsail Instance

1. **Go to AWS Lightsail Console:**
   - Visit: https://lightsail.aws.amazon.com/
   - Click "Create instance"

2. **Choose Instance Configuration:**
   - **Location:** Choose same region as your RDS database (us-east-1)
   - **Platform:** Linux/Unix
   - **Blueprint:** OS Only → Ubuntu 22.04 LTS
   - **Instance Plan:**
     - Start with $5/month plan (512 MB RAM, 1 vCPU)
     - Can upgrade later if needed

3. **Name your instance:** `multi-source-chat-app`

4. **Click "Create instance"** (takes ~1 minute)

### Step 2: Connect to Your Instance

1. **Open SSH:**
   - Click on your instance name
   - Click "Connect using SSH" (opens in browser)

### Step 3: Install Node.js

Run these commands in the SSH terminal:

```bash
# Update system
sudo apt update
sudo apt upgrade -y

# Install Node.js 20.x
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs

# Verify installation
node --version  # Should show v20.x.x
npm --version   # Should show 10.x.x

# Install PM2 (process manager to keep app running)
sudo npm install -g pm2
```

### Step 4: Upload Your Application

**Option A: Using Git (Recommended)**

```bash
# If your code is in GitHub/GitLab
git clone https://github.com/yourusername/your-repo.git
cd your-repo
```

**Option B: Manual Upload**

1. On your local machine, zip your project:
   ```bash
   cd /Users/santoshnaranapatty/claudecodetest/mysql-chat-app
   zip -r app.zip . -x "node_modules/*" -x ".git/*"
   ```

2. In Lightsail SSH, download the file:
   ```bash
   # Upload via Lightsail web interface or use scp
   # Then extract:
   unzip app.zip
   cd mysql-chat-app
   ```

### Step 5: Configure Environment Variables

```bash
# Create .env file
nano .env
```

Add your configuration (paste this and edit with your values):

```env
# Claude API Key
ANTHROPIC_API_KEY=sk-ant-api03-YOUR_KEY_HERE

# MySQL Database
DB_HOST=your_database_host
DB_PORT=3306
DB_USER=your_database_user
DB_PASSWORD=your_database_password
DB_NAME=your_database_name

# AWS S3 Configuration (Get from IAM - Step 6)
AWS_ACCESS_KEY_ID=your_access_key_here
AWS_SECRET_ACCESS_KEY=your_secret_key_here
AWS_REGION=us-east-1

# Server Configuration
PORT=3000
```

**Save:** Press `Ctrl+X`, then `Y`, then `Enter`

### Step 6: Get AWS Credentials for S3

1. **Go to IAM Console:**
   - Visit: https://console.aws.amazon.com/iam/

2. **Create a New User:**
   - Click "Users" → "Create user"
   - Username: `multi-source-chat-s3-access`
   - Click "Next"

3. **Set Permissions:**
   - Select "Attach policies directly"
   - Search and select: `AmazonS3ReadOnlyAccess`
   - (Or `AmazonS3FullAccess` if you want write access)
   - Click "Next" → "Create user"

4. **Create Access Key:**
   - Click on the new user
   - Go to "Security credentials" tab
   - Click "Create access key"
   - Select "Application running outside AWS"
   - Click "Next" → "Create access key"
   - **COPY** both "Access key ID" and "Secret access key"
   - Paste these into your `.env` file

### Step 7: Install Dependencies and Start Application

```bash
# Install backend dependencies
cd web/backend
npm install

# Install S3 MCP server dependencies
cd ../../s3-mcp-server
npm install

# Install MCP server dependencies
cd ../mcp-server
npm install

# Go back to backend directory
cd ../web/backend

# Start application with PM2
pm2 start server.js --name "chat-app"

# Make it start on system reboot
pm2 startup
pm2 save
```

### Step 8: Configure Firewall (Networking)

1. **Go to your Lightsail instance page**
2. **Click "Networking" tab**
3. **Add Firewall Rule:**
   - Application: Custom
   - Protocol: TCP
   - Port: 3000
   - Click "Create"

### Step 9: Access Your Application

**Your app is now live at:**
```
http://YOUR_INSTANCE_IP:3000
```

To find your IP:
- Look at your Lightsail instance dashboard
- Copy the "Public IP" address

---

## Option 2: AWS EC2 (More Control)

**Best for:** Users who need more control, scaling options

**Cost:** ~$8-50/month depending on instance type

### Step 1: Launch EC2 Instance

1. **Go to EC2 Console:**
   - Visit: https://console.aws.amazon.com/ec2/

2. **Launch Instance:**
   - Click "Launch Instance"
   - **Name:** `multi-source-chat-app`
   - **AMI:** Ubuntu Server 22.04 LTS
   - **Instance Type:** t3.micro (free tier) or t3.small
   - **Key Pair:** Create new or use existing (download .pem file)
   - **Network Settings:**
     - Allow SSH from your IP
     - Allow HTTP (port 80)
     - Allow Custom TCP (port 3000)
   - Click "Launch Instance"

3. **Connect via SSH:**
   ```bash
   # From your local terminal
   chmod 400 your-key.pem
   ssh -i your-key.pem ubuntu@YOUR_EC2_IP
   ```

4. **Follow Steps 3-7 from Lightsail guide above**

---

## Adding a Custom Domain (Optional)

### Step 1: Register Domain
- Use Route 53, GoDaddy, Namecheap, etc.

### Step 2: Point Domain to Your Server
1. **Get your server's public IP** (from Lightsail or EC2)
2. **Add DNS A Record:**
   - Host: `@` or your subdomain
   - Value: Your server IP
   - TTL: 3600

### Step 3: Set Up NGINX Reverse Proxy (Optional but recommended)

```bash
# Install NGINX
sudo apt install -y nginx

# Create NGINX configuration
sudo nano /etc/nginx/sites-available/chat-app

# Add this configuration:
server {
    listen 80;
    server_name your-domain.com;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}

# Enable the site
sudo ln -s /etc/nginx/sites-available/chat-app /etc/nginx/sites-enabled/
sudo rm /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl restart nginx
```

Now access at: `http://your-domain.com`

### Step 4: Add SSL/HTTPS (Recommended)

```bash
# Install Certbot
sudo apt install -y certbot python3-certbot-nginx

# Get SSL certificate (free from Let's Encrypt)
sudo certbot --nginx -d your-domain.com

# Auto-renewal is already set up!
```

Now access at: `https://your-domain.com` 🔒

---

## Managing Your Application

### View Logs
```bash
pm2 logs chat-app
```

### Restart Application
```bash
pm2 restart chat-app
```

### Stop Application
```bash
pm2 stop chat-app
```

### Check Status
```bash
pm2 status
```

### Update Code
```bash
cd /path/to/your/app
git pull  # If using git
pm2 restart chat-app
```

---

## Security Checklist

- [ ] Change default database password if using default
- [ ] Never commit `.env` file to Git
- [ ] Use IAM roles with minimal permissions (only S3 read if possible)
- [ ] Enable AWS CloudWatch for monitoring
- [ ] Set up SSL/HTTPS for production
- [ ] Configure firewall to only allow necessary ports
- [ ] Keep Node.js and system packages updated

---

## Cost Estimation

### Lightsail Option:
- **Server:** $5/month (512 MB RAM)
- **RDS Database:** Already have it! (~$15-30/month depending on size)
- **S3 Storage:** $0.023/GB + minimal request costs
- **Data Transfer:** First 1TB free with Lightsail
- **Total:** ~$5-10/month (server only, you already have DB)

### EC2 Option:
- **t3.micro:** ~$8/month (eligible for free tier first year)
- **t3.small:** ~$16/month (more reliable)
- **RDS Database:** Already have it!
- **S3:** Same as above
- **Total:** ~$8-20/month

---

## Troubleshooting

### Application Won't Start
```bash
# Check Node.js version
node --version  # Should be 18+

# Check logs
pm2 logs chat-app --lines 100

# Check if port 3000 is in use
sudo lsof -i :3000
```

### Can't Connect to Database
```bash
# Test database connection
telnet kaay-migration.cre2ksyiyonw.us-east-1.rds.amazonaws.com 3306

# Check security group on RDS
# Make sure it allows connections from your server's IP
```

### S3 Not Working
```bash
# Test AWS credentials
aws s3 ls  # Should list your buckets

# If aws CLI not installed:
sudo apt install -y awscli
aws configure  # Enter your credentials
```

---

## Next Steps

1. ✅ **Deploy to Lightsail** (Start here!)
2. ⚙️ **Configure domain name** (Optional)
3. 🔒 **Set up HTTPS** (Recommended)
4. 📊 **Set up monitoring** (CloudWatch)
5. 🔄 **Set up automatic backups** (For your code)

---

## Need Help?

**Common AWS Docs:**
- Lightsail: https://lightsail.aws.amazon.com/ls/docs/
- EC2: https://docs.aws.amazon.com/ec2/
- RDS: https://docs.aws.amazon.com/rds/
- IAM: https://docs.aws.amazon.com/iam/

**Your current setup:**
- Database: ✅ Already on AWS RDS
- Application: Need to deploy (use this guide!)
- S3: Optional, need IAM credentials

Good luck with your deployment! 🚀
