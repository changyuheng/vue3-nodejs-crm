const express = require('express');
const { db } = require('../models/database');
const { auth } = require('../middleware/auth');

const router = express.Router();

// 获取跟进记录列表
router.get('/', auth, (req, res) => {
  const { customer_id, sales_id, page = 1, pageSize = 20 } = req.query;
  const offset = (page - 1) * pageSize;
  
  let sql = `
    SELECT f.*, c.company_name, u.name as sales_name 
    FROM follow_records f 
    LEFT JOIN customers c ON f.customer_id = c.id 
    LEFT JOIN users u ON f.sales_id = u.id 
    WHERE 1=1
  `;
  const params = [];
  
  if (customer_id) {
    sql += ' AND f.customer_id = ?';
    params.push(customer_id);
  }
  if (sales_id) {
    sql += ' AND f.sales_id = ?';
    params.push(sales_id);
  }
  
  // 业务员只能看自己的跟进记录
  if (req.user.role === 'sales') {
    sql += ' AND f.sales_id = ?';
    params.push(req.user.id);
  }
  
  const countSql = sql.replace('SELECT f.*, c.company_name, u.name as sales_name', 'SELECT COUNT(*) as total');
  const total = db.prepare(countSql).get(...params).total;
  
  sql += ' ORDER BY f.created_at DESC LIMIT ? OFFSET ?';
  params.push(parseInt(pageSize), offset);
  
  const records = db.prepare(sql).all(...params);
  res.json({ list: records, total, page: parseInt(page), pageSize: parseInt(pageSize) });
});

// 创建跟进记录
router.post('/', auth, (req, res) => {
  const { customer_id, follow_method, content, next_visit_date } = req.body;
  
  const result = db.prepare(`
    INSERT INTO follow_records (customer_id, sales_id, follow_method, content, next_visit_date)
    VALUES (?, ?, ?, ?, ?)
  `).run(customer_id, req.user.id, follow_method, content, next_visit_date);
  
  // 更新客户跟进进度
  db.prepare('UPDATE customers SET follow_progress = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run('跟进中', customer_id);
  
  res.json({ id: result.lastInsertRowid, message: '登记成功' });
});

// 获取回访预警列表
router.get('/warnings', auth, (req, res) => {
  const warningDays = db.prepare("SELECT value FROM system_settings WHERE key = 'visit_warning_days'").get();
  const days = warningDays ? parseInt(warningDays.value) : 30;
  
  // 查找超过指定天数未跟进的客户
  const sql = `
    SELECT c.*, u.name as sales_name,
      (SELECT MAX(created_at) FROM follow_records WHERE customer_id = c.id) as last_follow_time
    FROM customers c
    LEFT JOIN users u ON c.sales_id = u.id
    WHERE c.cooperation_status != '已流失'
      AND (
        (SELECT MAX(created_at) FROM follow_records WHERE customer_id = c.id) IS NULL
        OR datetime((SELECT MAX(created_at) FROM follow_records WHERE customer_id = c.id)) < datetime('now', '-' || ? || ' days')
      )
  `;
  
  let finalSql = sql;
  if (req.user.role === 'sales') {
    finalSql += ' AND c.sales_id = ?';
  }
  
  const params = [days];
  if (req.user.role === 'sales') {
    params.push(req.user.id);
  }
  
  const warnings = db.prepare(finalSql).all(...params);
  res.json(warnings);
});

module.exports = router;
