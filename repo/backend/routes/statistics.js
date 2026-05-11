const express = require('express');
const XLSX = require('xlsx');
const { db } = require('../models/database');
const { auth, checkRole } = require('../middleware/auth');

const router = express.Router();

// 统计概览
router.get('/overview', auth, (req, res) => {
  const { start_date, end_date } = req.query;
  
  let dateFilter = '';
  const params = [];
  
  if (start_date && end_date) {
    dateFilter = ' AND date(created_at) BETWEEN ? AND ?';
    params.push(start_date, end_date);
  }
  
  // 客户统计
  const customerStats = db.prepare(`
    SELECT 
      COUNT(*) as total,
      SUM(CASE WHEN cooperation_status = '成交客户' THEN 1 ELSE 0 END) as deal_count,
      SUM(CASE WHEN cooperation_status = '潜在客户' THEN 1 ELSE 0 END) as potential_count
    FROM customers WHERE 1=1 ${dateFilter}
  `).get(...params);
  
  // 跟进统计
  const followStats = db.prepare(`
    SELECT COUNT(*) as total FROM follow_records WHERE 1=1 ${dateFilter}
  `).get(...params);
  
  // 商机统计
  const opportunityStats = db.prepare(`
    SELECT 
      COUNT(*) as total,
      SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END) as approved_count,
      SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending_count
    FROM opportunities WHERE 1=1 ${dateFilter}
  `).get(...params);
  
  // 合同统计
  const contractStats = db.prepare(`
    SELECT COUNT(*) as total, SUM(amount) as total_amount FROM contracts WHERE status = '有效' ${dateFilter}
  `).get(...params);
  
  res.json({
    customer: customerStats,
    follow: followStats,
    opportunity: opportunityStats,
    contract: contractStats
  });
});

// 按行业统计
router.get('/by-industry', auth, (req, res) => {
  const stats = db.prepare(`
    SELECT 
      industry,
      COUNT(*) as customer_count,
      SUM(CASE WHEN cooperation_status = '成交客户' THEN 1 ELSE 0 END) as deal_count
    FROM customers 
    WHERE industry IS NOT NULL AND industry != ''
    GROUP BY industry
    ORDER BY customer_count DESC
  `).all();
  
  res.json(stats);
});

// 按客户类型统计
router.get('/by-category', auth, (req, res) => {
  const stats = db.prepare(`
    SELECT 
      cc.name as category_name,
      COUNT(c.id) as customer_count,
      SUM(CASE WHEN c.cooperation_status = '成交客户' THEN 1 ELSE 0 END) as deal_count
    FROM customer_categories cc
    LEFT JOIN customers c ON cc.id = c.category_id
    GROUP BY cc.id
    ORDER BY customer_count DESC
  `).all();
  
  res.json(stats);
});

// 业务员业绩排行
router.get('/sales-ranking', auth, (req, res) => {
  const { start_date, end_date } = req.query;
  
  let dateFilter = '';
  const params = [];
  
  if (start_date && end_date) {
    dateFilter = ' AND date(f.created_at) BETWEEN ? AND ?';
    params.push(start_date, end_date);
  }
  
  const ranking = db.prepare(`
    SELECT 
      u.id, u.name, u.department,
      COUNT(DISTINCT f.id) as follow_count,
      COUNT(DISTINCT CASE WHEN c.cooperation_status = '成交客户' THEN c.id END) as deal_count,
      COUNT(DISTINCT c.id) as customer_count
    FROM users u
    LEFT JOIN customers c ON u.id = c.sales_id
    LEFT JOIN follow_records f ON u.id = f.sales_id ${dateFilter}
    WHERE u.role IN ('sales', 'manager')
    GROUP BY u.id
    ORDER BY deal_count DESC, follow_count DESC
  `).all(...params);
  
  res.json(ranking);
});

// 跟进记录统计
router.get('/follow-stats', auth, (req, res) => {
  const { start_date, end_date, group_by = 'day' } = req.query;
  
  let dateFormat = '%Y-%m-%d';
  if (group_by === 'month') {
    dateFormat = '%Y-%m';
  } else if (group_by === 'week') {
    dateFormat = '%Y-W%W';
  }
  
  let sql = `
    SELECT 
      strftime('${dateFormat}', created_at) as date,
      COUNT(*) as count
    FROM follow_records
    WHERE 1=1
  `;
  
  const params = [];
  if (start_date && end_date) {
    sql += ' AND date(created_at) BETWEEN ? AND ?';
    params.push(start_date, end_date);
  }
  
  sql += ` GROUP BY date ORDER BY date`;
  
  const stats = db.prepare(sql).all(...params);
  res.json(stats);
});

// 导出Excel
router.get('/export', auth, checkRole('admin', 'manager'), (req, res) => {
  const { type } = req.query;
  
  let data = [];
  let headers = [];
  let sheetName = '数据';
  
  switch (type) {
    case 'customers':
      headers = ['公司名称', '联系人', '电话', '行业', '合作状态', '跟进进度', '业务员'];
      data = db.prepare(`
        SELECT c.company_name, c.contact_person, c.phone, c.industry, 
               c.cooperation_status, c.follow_progress, u.name as sales_name
        FROM customers c
        LEFT JOIN users u ON c.sales_id = u.id
      `).all().map(row => Object.values(row));
      sheetName = '客户列表';
      break;
    case 'follows':
      headers = ['公司名称', '跟进方式', '跟进内容', '业务员', '跟进时间'];
      data = db.prepare(`
        SELECT c.company_name, f.follow_method, f.content, u.name as sales_name, f.created_at
        FROM follow_records f
        LEFT JOIN customers c ON f.customer_id = c.id
        LEFT JOIN users u ON f.sales_id = u.id
      `).all().map(row => Object.values(row));
      sheetName = '跟进记录';
      break;
    case 'contracts':
      headers = ['合同编号', '公司名称', '金额', '开始日期', '结束日期', '状态', '业务员'];
      data = db.prepare(`
        SELECT ct.contract_no, c.company_name, ct.amount, ct.start_date, ct.end_date, ct.status, u.name as sales_name
        FROM contracts ct
        LEFT JOIN customers c ON ct.customer_id = c.id
        LEFT JOIN users u ON ct.sales_id = u.id
      `).all().map(row => Object.values(row));
      sheetName = '合同列表';
      break;
    default:
      return res.status(400).json({ message: '无效的导出类型' });
  }
  
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet([headers, ...data]);
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
  
  const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  
  res.setHeader('Content-Disposition', `attachment; filename="${type}_${Date.now()}.xlsx"`);
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.send(buffer);
});

module.exports = router;
