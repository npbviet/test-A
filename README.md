# Facebook AI Poster - Backend API

Backend API server cho ứng dụng Facebook AI Poster, được xây dựng với Node.js + Express theo mô hình MVC.

## Cấu trúc MVC

```
back-end/
├── src/
│   ├── models/          # Models - Xử lý dữ liệu
│   │   └── TokenModel.ts
│   ├── controllers/     # Controllers - Xử lý logic nghiệp vụ
│   │   ├── AuthController.ts
│   │   └── PostController.ts
│   ├── routes/          # Routes - Định nghĩa API endpoints
│   │   ├── authRoutes.ts
│   │   └── postRoutes.ts
│   └── utils/           # Utilities
│       └── firebase.ts
├── server.ts            # Entry point
├── package.json
└── tsconfig.json
```

## Cài đặt

```bash
npm install
# hoặc
pnpm install

# Sau khi cài đặt, chạy Prisma để tạo database schema
npx prisma generate
npx prisma db push
# hoặc sử dụng migration
npx prisma migrate dev --name init
```

## Biến môi trường

Tạo file `.env` với các biến sau:

```env
# Server
PORT=3001
BASE_URL=http://localhost:3001
FRONTEND_URL=http://localhost:3000

# Facebook/Meta App
META_APP_ID=your_app_id
META_APP_SECRET=your_app_secret

# MySQL Database
# Format: mysql://USER:PASSWORD@HOST:PORT/DATABASE
DATABASE_URL="mysql://root:password@localhost:3306/facebook_ai_poster?schema=public"

# Gemini AI
GEMINI_API_KEY=your_gemini_api_key

# Optional
SKIP_DATABASE_WRITE=false
NODE_ENV=development
```

## Chạy server

### Development mode
```bash
npm run dev
# hoặc sử dụng tsx (nhanh hơn)
npm run dev:tsx
```

### Production mode
```bash
npm run build
npm start
```

Server sẽ chạy tại `http://localhost:3001` (hoặc port được cấu hình).

## API Endpoints

### Authentication
- `GET /api/auth` - Facebook OAuth callback

### Posts
- `GET /api/post/check-auth` - Kiểm tra authentication
- `POST /api/post/create` - Tạo nội dung bài đăng với AI
- `POST /api/post/edit` - Chỉnh sửa nội dung
- `POST /api/post/publish` - Đăng bài lên Facebook

### Health Check
- `GET /health` - Kiểm tra trạng thái server

## Mô hình MVC

- **Models**: Xử lý tương tác với database (MySQL qua Prisma ORM)
- **Controllers**: Xử lý logic nghiệp vụ và trả về response
- **Routes**: Định nghĩa các endpoint và mapping với controllers

## Database Setup

### 1. Tạo MySQL Database

```sql
CREATE DATABASE facebook_ai_poster;
```

### 2. Chạy Prisma Migrations

```bash
# Tạo migration từ schema
npx prisma migrate dev --name init

# Hoặc push schema trực tiếp (development)
npx prisma db push
```

### 3. Generate Prisma Client

```bash
npx prisma generate
```

### 4. Xem database (Prisma Studio)

```bash
npx prisma studio
```

## Database Schema

Bảng `tokens` chứa thông tin Facebook Page tokens:
- `id`: UUID (primary key)
- `userId`: Facebook User ID
- `pageId`: Facebook Page ID (unique)
- `pageAccessToken`: Access token của page
- `pageName`: Tên của page
- `createdAt`: Thời gian tạo
- `updatedAt`: Thời gian cập nhật
