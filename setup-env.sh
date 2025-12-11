#!/bin/bash

# Script to create .env file if it doesn't exist

if [ ! -f .env ]; then
    cat > .env << 'EOF'
# Server Configuration
PORT=3001
BASE_URL=http://localhost:3001
FRONTEND_URL=http://localhost:3000

# Facebook/Meta App Configuration
META_APP_ID=your_meta_app_id
META_APP_SECRET=your_meta_app_secret

# MySQL Database Configuration
# Format: mysql://USER:PASSWORD@HOST:PORT/DATABASE
# Example: mysql://root:password@localhost:3306/facebook_ai_poster
DATABASE_URL="mysql://root:password@localhost:3306/facebook_ai_poster?schema=public"

# Gemini AI Configuration
GEMINI_API_KEY=your_gemini_api_key

# Optional Configuration
SKIP_DATABASE_WRITE=false
NODE_ENV=development
EOF
    echo "✅ File .env đã được tạo!"
    echo "⚠️  Vui lòng chỉnh sửa file .env và cập nhật các giá trị thực tế:"
    echo "   - DATABASE_URL: Thay đổi user, password, host, port, database name"
    echo "   - META_APP_ID và META_APP_SECRET"
    echo "   - GEMINI_API_KEY"
else
    echo "⚠️  File .env đã tồn tại. Không tạo mới."
fi

