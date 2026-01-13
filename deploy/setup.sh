#!/bin/bash
# NodePrint Server Setup Script
# Run once on server to configure nginx and cron

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"

echo "=== NodePrint Server Setup ==="
echo "Project directory: $PROJECT_DIR"

# Check if running as root
if [ "$EUID" -ne 0 ]; then
    echo "Please run as root"
    exit 1
fi

# Create symlink for nginx
echo "Creating symlink for nginx..."
ln -sfn "$PROJECT_DIR/dist" /var/www/html/nodeprint
echo "Symlink created: /var/www/html/nodeprint -> $PROJECT_DIR/dist"

# Add nginx config if not exists
NGINX_CONF="/etc/nginx/sites-available/zakupki"
if ! grep -q "location /nodeprint/" "$NGINX_CONF" 2>/dev/null; then
    echo "Adding nginx configuration..."

    # Find the last closing brace and insert before it
    # Create temp file with new config
    cat >> /tmp/nodeprint_nginx.conf << 'NGINX'

    # NodePrint SPA
    location /nodeprint/ {
        alias /var/www/html/nodeprint/;
        try_files $uri $uri/ /nodeprint/index.html;
    }

    # NodePrint MiniMax API proxy
    location /nodeprint/api/minimax/ {
        proxy_pass https://api.minimax.io/anthropic/;
        proxy_ssl_server_name on;
        proxy_set_header Host api.minimax.io;
        proxy_set_header x-api-key MINIMAX_API_KEY_PLACEHOLDER;
    }
NGINX

    echo "NOTE: You need to manually add the nginx config and replace MINIMAX_API_KEY_PLACEHOLDER"
    echo "Config to add:"
    cat /tmp/nodeprint_nginx.conf
    rm /tmp/nodeprint_nginx.conf
fi

# Setup cron job
CRON_JOB="*/5 * * * * $PROJECT_DIR/deploy/update.sh >> /var/log/nodeprint_update.log 2>&1"
if ! crontab -l 2>/dev/null | grep -q "nodeprint"; then
    echo "Adding cron job..."
    (crontab -l 2>/dev/null; echo "$CRON_JOB") | crontab -
    echo "Cron job added"
else
    echo "Cron job already exists"
fi

# Make update script executable
chmod +x "$PROJECT_DIR/deploy/update.sh"

echo ""
echo "=== Setup Complete ==="
echo "1. Add nginx config manually (see above)"
echo "2. Replace MINIMAX_API_KEY_PLACEHOLDER with actual key"
echo "3. Run: nginx -t && systemctl reload nginx"
echo "4. Access at: http://YOUR_SERVER/nodeprint/"
