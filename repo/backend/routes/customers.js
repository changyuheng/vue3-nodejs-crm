const express = require('express');
const multer = require('multer');
const path = require('path');
const { db } = require('../models/database');
const { auth, checkRole } = require('../middleware/auth');

const router = express.Router();

// 配置文件上传
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, '..', 'db', 'uploads'));
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});
const upload = multer({ storage });

// 获取客户列表
router.get('/', auth, (req, res) => {
  const { keyword, category_id, status, sales_id, page = 1, pageSize = 20 } = req.query;
  const offset = (page - 1) * pageSize;
  
  let sql = `
    SELECT c.*, cc.name as category_name, u.name as sales_name 
    FROM customers c 
    LEFT JOIN customer_categories cc ON c.category_id = cc.id 
    LEFT JOIN users u ON c.sales_id = u.id 
    WHERE 1=1
  `;
  const params = [];
  
  if (keyword) {
    sql += ' AND (c.company_name LIKE ? OR c.contact_person LIKE ? OR c.phone LIKE ?)';
    const likeKeyword = `%${keyword}%`;
    params.push(likeKeyword, likeKeyword, likeKeyword);
  }
  if (category_id) {
    sql += ' AND c.category_id = ?';
    params.push(category_id);
  }
  if (status) {
    sql += ' AND c.cooperation_status = ?';
    params.push(status);
  }
  if (sales_id) {
    sql += ' AND c.sales_id = ?';
    params.push(sales_id);
  }
  
  // 业务员只能看自己的客户
  if (req.user.role === 'sales') {
    sql += ' AND c.sales_id = ?';
    params.push(req.user.id);
  }
  
  // 获取总数
  const countSql = sql.replace('SELECT c.*, cc.name as category_name, u.name as sales_name', 'SELECT COUNT(*) as total');
  const total = db.prepare(countSql).get(...params).total;
  
  sql += ' ORDER BY c.updated_at DESC LIMIT ? OFFSET ?';
  params.push(parseInt(pageSize), offset);
  
  const customers = db.prepare(sql).all(...params);
  res.json({ list: customers, total, page: parseInt(page), pageSize: parseInt(pageSize) });
});

// 获取客户详情
router.get('/:id', auth, (req, res) => {
  const customer = db.prepare(`
    SELECT c.*, cc.name as category_name, u.name as sales_name 
    FROM customers c 
    LEFT JOIN customer_categories cc ON c.category_id = cc.id 
    LEFT JOIN users u ON c.sales_id = u.id 
    WHERE c.id = ?
  `).get(req.params.id);
  
  if (!customer) {
    return res.status(404).json({ message: '客户不存在' });
  }
  
  res.json(customer);
});

// 创建客户
router.post('/', auth, (req, res) => {
  const { company_name, contact_person, phone, industry, category_id, cooperation_status, follow_progress, sales_id, images } = req.body;
  
  const result = db.prepare(`
    INSERT INTO customers (company_name, contact_person, phone, industry, category_id, cooperation_status, follow_progress, sales_id, images)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(company_name, contact_person, phone, industry, category_id, cooperation_status || '潜在客户', follow_progress || '初步接触', sales_id || req.user.id, images);
  
  res.json({ id: result.lastInsertRowid, message: '创建成功' });
});

// 更新客户
router.put('/:id', auth, (req, res) => {
  const { company_name, contact_person, phone, industry, category_id, cooperation_status, follow_progress, sales_id, images } = req.body;
  
  db.prepare(`
    UPDATE customers SET 
      company_name = ?, contact_person = ?, phone = ?, industry = ?, 
      category_id = ?, cooperation_status = ?, follow_progress = ?, sales_id = ?, images = ?,
      updated_at = CURRENT_TIMESTAMP 
    WHERE id = ?
  `).run(company_name, contact_person, phone, industry, category_id, cooperation_status, follow_progress, sales_id, images, req.params.id);
  
  res.json({ message: '更新成功' });
});

// 删除客户
router.delete('/:id', auth, checkRole('admin', 'manager'), (req, res) => {
  db.prepare('DELETE FROM customers WHERE id = ?').run(req.params.id);
  res.json({ message: '删除成功' });
});

// 上传图片
router.post('/upload', auth, upload.single('file'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ message: '请选择文件' });
  }
  res.json({ url: `/uploads/${req.file.filename}` });
});

module.exports = router;
