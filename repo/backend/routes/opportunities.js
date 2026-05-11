const express = require('express');
const { db } = require('../models/database');
const { auth, checkRole } = require('../middleware/auth');

const router = express.Router();

// 获取商机列表
router.get('/', auth, (req, res) => {
  const { status, page = 1, pageSize = 20 } = req.query;
  const offset = (page - 1) * pageSize;
  
  let sql = `
    SELECT o.*, c.company_name, u.name as sales_name 
    FROM opportunities o 
    LEFT JOIN customers c ON o.customer_id = c.id 
    LEFT JOIN users u ON o.sales_id = u.id 
    WHERE 1=1
  `;
  const params = [];
  
  if (status) {
    sql += ' AND o.status = ?';
    params.push(status);
  }
  
  // 业务员只能看自己的商机
  if (req.user.role === 'sales') {
    sql += ' AND o.sales_id = ?';
    params.push(req.user.id);
  }
  
  const countSql = sql.replace('SELECT o.*, c.company_name, u.name as sales_name', 'SELECT COUNT(*) as total');
  const total = db.prepare(countSql).get(...params).total;
  
  sql += ' ORDER BY o.created_at DESC LIMIT ? OFFSET ?';
  params.push(parseInt(pageSize), offset);
  
  const opportunities = db.prepare(sql).all(...params);
  res.json({ list: opportunities, total, page: parseInt(page), pageSize: parseInt(pageSize) });
});

// 创建商机申请
router.post('/', auth, (req, res) => {
  const { customer_id, title, amount } = req.body;
  
  const result = db.prepare(`
    INSERT INTO opportunities (customer_id, sales_id, title, amount, status)
    VALUES (?, ?, ?, ?, 'pending')
  `).run(customer_id, req.user.id, title, amount);
  
  res.json({ id: result.lastInsertRowid, message: '申请提交成功' });
});

// 审批商机（主管/管理员）
router.put('/:id/approve', auth, checkRole('admin', 'manager'), (req, res) => {
  const { status, reject_reason } = req.body;
  
  db.prepare(`
    UPDATE opportunities SET status = ?, reject_reason = ?, updated_at = CURRENT_TIMESTAMP 
    WHERE id = ?
  `).run(status, reject_reason || null, req.params.id);
  
  res.json({ message: '审批完成' });
});

// 删除商机
router.delete('/:id', auth, (req, res) => {
  const opportunity = db.prepare('SELECT * FROM opportunities WHERE id = ?').get(req.params.id);
  
  if (!opportunity) {
    return res.status(404).json({ message: '商机不存在' });
  }
  
  // 业务员只能删除自己的待审批商机
  if (req.user.role === 'sales' && (opportunity.sales_id !== req.user.id || opportunity.status !== 'pending')) {
    return res.status(403).json({ message: '无权限删除' });
  }
  
  db.prepare('DELETE FROM opportunities WHERE id = ?').run(req.params.id);
  res.json({ message: '删除成功' });
});

module.exports = router;
