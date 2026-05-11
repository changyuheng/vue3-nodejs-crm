# CRM客户管理系统 Dockerfile

# 前端构建阶段
FROM public.ecr.aws/docker/library/node:20-alpine AS frontend-builder

WORKDIR /app/frontend

COPY repo/frontend/package.json ./

RUN npm config set registry https://registry.npmmirror.com && npm install

COPY repo/frontend/ ./

RUN npm run build

# 后端构建阶段（需要编译工具来构建 better-sqlite3）
FROM public.ecr.aws/docker/library/node:20-alpine AS backend-builder

RUN apk add --no-cache python3 make g++

WORKDIR /app/backend

COPY repo/backend/package.json ./

RUN npm config set registry https://registry.npmmirror.com && npm install

COPY repo/backend/ ./

# 最终运行阶段
FROM public.ecr.aws/docker/library/node:20-alpine

# 安装运行时依赖
RUN apk add --no-cache sqlite

# 创建工作目录
WORKDIR /app

# 创建目录结构
RUN mkdir -p /app/frontend /app/backend /app/db /app/db/uploads

# 复制后端代码
COPY --from=backend-builder /app/backend /app/backend

# 复制前端构建产物
COPY --from=frontend-builder /app/frontend/dist /app/frontend/dist

# 设置数据库目录权限
RUN chmod -R 755 /app/db

# 暴露端口
EXPOSE 3000

# 设置环境变量
ENV NODE_ENV=production
ENV PORT=3000

# 工作目录切换到后端
WORKDIR /app/backend

# 启动命令
CMD ["node", "server.js"]
