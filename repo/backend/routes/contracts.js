const express = require('express');
const { db } = require('../models/database');
const { auth, checkRole } = require('../middleware/auth');

const router = express.Router();

// 获取合同列表
router.get('/', auth, (req, res) => {
  const { status, customer_id, page = 1, pageSize = 20 } = req.query;
  const offset = (page - 1) * pageSize;
  
  let sql = `
    SELECT ct.*, c.company_name, u.name as sales_name 
    FROM contracts ct 
    LEFT JOIN customers c ON ct.customer_id = c.id 
    LEFT JOIN users u ON ct.sales_id = u.id 
    WHERE 1=1
  `;
  const params = [];
  
  if (status) {
    sql += ' AND ct.status = ?';
    params.push(status);
  }
  if (customer_id) {
    sql += ' AND ct.customer_id = ?';
    params.push(customer_id);
  }
  
  // 业务员只能看自己的合同
  if (req.user.role === 'sales') {
    sql += ' AND ct.sales_id = ?';
    params.push(req.user.id);
  }
  
  const countSql = sql.replace('SELECT ct.*, c.company_name, u.name as sales_name', 'SELECT COUNT(*) as total');
  const total = db.prepare(countSql).get(...params).total;
  
  sql += ' ORDER BY ct.created_at DESC LIMIT ? OFFSET ?';
  params.push(parseInt(pageSize), offset);
  
  const contracts = db.prepare(sql).all(...params);
  res.json({ list: contracts, total, page: parseInt(page), pageSize: parseInt(pageSize) });
});

// 创建合同
router.post('/', auth, (req, res) => {
  const { customer_id, contract_no, amount, start_date, end_date } = req.body;
  
  const exists = db.prepare('SELECT id FROM contracts WHERE contract_no = ?').get(contract_no);
  if (exists) {
    return res.status(400).json({ message: '合同编号已存在' });
  }
  
  const result = db.prepare(`
    INSERT INTO contracts (customer_id, sales_id, contract_no, amount, start_date, end_date, status)
    VALUES (?, ?, ?, ?, ?, ?, '有效')
  `).run(customer_id, req.user.id, contract_no, amount, start_date, end_date);
  
  res.json({ id: result.lastInsertRowid, message: '录入成功' });
});

// 续签合同
router.post('/:id/renew', auth, (req, res) => {
  const { amount, start_date, end_date } = req.body;
  const oldContract = db.prepare('SELECT * FROM contracts WHERE id = ?').get(req.params.id);
  
  if (!oldContract) {
    return res.status(404).json({ message: '合同不存在' });
  }
  
  // 生成新合同编号
  const newContractNo = oldContract.contract_no + '-R' + Date.now();
  
  const result = db.prepare(`
    INSERT INTO contracts (customer_id, sales_id, contract_no, amount, start_date, end_date, status)
    VALUES (?, ?, ?, ?, ?, ?, '有效')
  `).run(oldContract.customer_id, oldContract.sales_id, newContractNo, amount, start_date, end_date);
  
  // 将原合同标记为已续签
  db.prepare("UPDATE contracts SET status = '已续签', updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(req.params.id);
  
  res.json({ id: result.lastInsertRowid, message: '续签成功' });
});

// 终止合同
router.put('/:id/terminate', auth, (req, res) => {
  db.prepare("UPDATE contracts SET status = '已终止', updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(req.params.id);
  res.json({ message: '合同已终止' });
});

// 获取即将到期合同
router.get('/expiring', auth, (req, res) => {
  const warningDays = db.prepare("SELECT value FROM system_settings WHERE key = 'contract_warning_days'").get();
  const days = warningDays ? parseInt(warningDays.value) : 30;
  
  let sql = `
    SELECT ct.*, c.company_name, u.name as sales_name 
    FROM contracts ct 
    LEFT JOIN customers c ON ct.customer_id = c.id 
    LEFT JOIN users u ON ct.sales_id = u.id 
    WHERE ct.status = '有效' 
      AND date(ct.end_date) <= date('now', '+' || ? || ' days')
      AND date(ct.end_date) >= date('now')
  `;
  
  const params = [days];
  if (req.user.role === 'sales') {
    sql += ' AND ct.sales_id = ?';
    params.push(req.user.id);
  }
  
  sql += ' ORDER BY ct.end_date ASC';
  
  const contracts = db.prepare(sql).all(...params);
  res.json(contracts);
});

module.exports = router;
