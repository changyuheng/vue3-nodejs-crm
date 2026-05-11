const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const { initDatabase } = require('./models/database');

// 初始化数据库
initDatabase();

// 数据库和上传目录路径（Docker环境使用/app/db，本地开发使用相对路径）
const isDocker = fs.existsSync('/app/db');
const dbBasePath = isDocker ? '/app/db' : path.join(__dirname, 'db');

// 确保上传目录存在
const uploadDir = path.join(dbBasePath, 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const app = express();

// 中间件
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// 静态文件 - 上传文件
app.use('/uploads', express.static(uploadDir));

// API路由
app.use('/api/auth', require('./routes/auth'));
app.use('/api/categories', require('./routes/categories'));
app.use('/api/customers', require('./routes/customers'));
app.use('/api/follows', require('./routes/follows'));
app.use('/api/opportunities', require('./routes/opportunities'));
app.use('/api/contracts', require('./routes/contracts'));
app.use('/api/statistics', require('./routes/statistics'));
app.use('/api/system', require('./routes/system').router);

// 健康检查
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// 前端静态文件服务（生产环境）
const frontendPath = isDocker ? '/app/frontend/dist' : path.join(__dirname, '..', 'frontend', 'dist');
if (fs.existsSync(frontendPath)) {
  app.use(express.static(frontendPath));
  // SPA路由回退
  app.get('*', (req, res) => {
    res.sendFile(path.join(frontendPath, 'index.html'));
  });
}

// 错误处理
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ message: '服务器内部错误', error: err.message });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`CRM系统运行在端口 ${PORT}`);
  console.log(`数据库路径: ${dbBasePath}`);
});
