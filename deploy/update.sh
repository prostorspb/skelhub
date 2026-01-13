#!/bin/bash
# NodePrint Auto-Update Script
# Cron: */5 * * * * /opt/nodeprint/deploy/update.sh >> /var/log/nodeprint_update.log 2>&1

cd /opt/nodeprint || exit 1

echo "$(date): Starting update..."

# Fetch latest changes
git fetch origin main --quiet

# Check if there are new commits
LOCAL=$(git rev-parse HEAD)
REMOTE=$(git rev-parse origin/main)

if [ "$LOCAL" != "$REMOTE" ]; then
    echo "$(date): New commits found, updating..."
    git pull origin main

    echo "$(date): Installing dependencies..."
    npm install --silent

    echo "$(date): Building..."
    npm run build

    echo "$(date): Update complete!"
else
    echo "$(date): Already up to date"
fi
