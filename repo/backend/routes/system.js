const express = require('express');
const { db } = require('../models/database');
const { auth, checkRole } = require('../middleware/auth');

const router = express.Router();

// 获取操作日志
router.get('/logs', auth, checkRole('admin', 'manager'), (req, res) => {
  const { module, action, page = 1, pageSize = 20 } = req.query;
  const offset = (page - 1) * pageSize;
  
  let sql = `
    SELECT ol.*, u.name as user_name 
    FROM operation_logs ol 
    LEFT JOIN users u ON ol.user_id = u.id 
    WHERE 1=1
  `;
  const params = [];
  
  if (module) {
    sql += ' AND ol.module = ?';
    params.push(module);
  }
  if (action) {
    sql += ' AND ol.action = ?';
    params.push(action);
  }
  
  const countSql = sql.replace('SELECT ol.*, u.name as user_name', 'SELECT COUNT(*) as total');
  const total = db.prepare(countSql).get(...params).total;
  
  sql += ' ORDER BY ol.created_at DESC LIMIT ? OFFSET ?';
  params.push(parseInt(pageSize), offset);
  
  const logs = db.prepare(sql).all(...params);
  res.json({ list: logs, total, page: parseInt(page), pageSize: parseInt(pageSize) });
});

// 记录操作日志
const logOperation = (userId, action, module, detail, ip = '') => {
  try {
    db.prepare(`
      INSERT INTO operation_logs (user_id, action, module, detail, ip)
      VALUES (?, ?, ?, ?, ?)
    `).run(userId, action, module, detail, ip);
  } catch (error) {
    console.error('记录日志失败:', error);
  }
};

// 获取系统设置
router.get('/settings', auth, (req, res) => {
  const settings = db.prepare('SELECT key, value FROM system_settings').all();
  const result = {};
  settings.forEach(s => {
    result[s.key] = s.value;
  });
  res.json(result);
});

// 更新系统设置
router.put('/settings', auth, checkRole('admin'), (req, res) => {
  const settings = req.body;
  
  Object.entries(settings).forEach(([key, value]) => {
    db.prepare(`
      INSERT INTO system_settings (key, value, updated_at) 
      VALUES (?, ?, CURRENT_TIMESTAMP)
      ON CONFLICT(key) DO UPDATE SET value = ?, updated_at = CURRENT_TIMESTAMP
    `).run(key, value, value);
  });
  
  res.json({ message: '设置更新成功' });
});

// 数据备份（导出数据库）
router.get('/backup', auth, checkRole('admin'), (req, res) => {
  const fs = require('fs');
  const path = require('path');
  const dbPath = path.join(__dirname, '..', 'db', 'crm.db');
  
  if (!fs.existsSync(dbPath)) {
    return res.status(404).json({ message: '数据库文件不存在' });
  }
  
  const backupPath = path.join(__dirname, '..', 'db', `crm_backup_${Date.now()}.db`);
  fs.copyFileSync(dbPath, backupPath);
  
  res.download(backupPath, `crm_backup_${new Date().toISOString().split('T')[0]}.db`, (err) => {
    if (!err) {
      fs.unlinkSync(backupPath);
    }
  });
});

module.exports = { router, logOperation };
