const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { db } = require('../models/database');
const { auth, checkRole, JWT_SECRET } = require('../middleware/auth');

const router = express.Router();

// 登录
router.post('/login', (req, res) => {
  const { username, password } = req.body;
  
  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
  
  if (!user) {
    return res.status(400).json({ message: '用户名或密码错误' });
  }
  
  if (user.status !== 1) {
    return res.status(400).json({ message: '账号已被禁用' });
  }
  
  const isMatch = bcrypt.compareSync(password, user.password);
  if (!isMatch) {
    return res.status(400).json({ message: '用户名或密码错误' });
  }
  
  const token = jwt.sign(
    { id: user.id, username: user.username, name: user.name, role: user.role },
    JWT_SECRET,
    { expiresIn: '24h' }
  );
  
  res.json({
    token,
    user: {
      id: user.id,
      username: user.username,
      name: user.name,
      department: user.department,
      region: user.region,
      role: user.role
    }
  });
});

// 获取当前用户信息
router.get('/me', auth, (req, res) => {
  const user = db.prepare('SELECT id, username, name, department, region, role, status FROM users WHERE id = ?').get(req.user.id);
  res.json(user);
});

// 修改密码
router.put('/password', auth, (req, res) => {
  const { oldPassword, newPassword } = req.body;
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  
  if (!bcrypt.compareSync(oldPassword, user.password)) {
    return res.status(400).json({ message: '原密码错误' });
  }
  
  const hashedPassword = bcrypt.hashSync(newPassword, 10);
  db.prepare('UPDATE users SET password = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(hashedPassword, req.user.id);
  
  res.json({ message: '密码修改成功' });
});

// 获取用户列表（管理员/主管）
router.get('/users', auth, checkRole('admin', 'manager'), (req, res) => {
  const users = db.prepare(`
    SELECT id, username, name, department, region, role, status, created_at 
    FROM users ORDER BY created_at DESC
  `).all();
  res.json(users);
});

// 创建用户（管理员）
router.post('/users', auth, checkRole('admin'), (req, res) => {
  const { username, password, name, department, region, role } = req.body;
  
  const exists = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
  if (exists) {
    return res.status(400).json({ message: '用户名已存在' });
  }
  
  const hashedPassword = bcrypt.hashSync(password, 10);
  const result = db.prepare(`
    INSERT INTO users (username, password, name, department, region, role, status)
    VALUES (?, ?, ?, ?, ?, ?, 1)
  `).run(username, hashedPassword, name, department, region, role || 'sales');
  
  res.json({ id: result.lastInsertRowid, message: '创建成功' });
});

// 更新用户状态（管理员）
router.put('/users/:id/status', auth, checkRole('admin'), (req, res) => {
  const { status } = req.body;
  db.prepare('UPDATE users SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(status, req.params.id);
  res.json({ message: '状态更新成功' });
});

// 更新用户信息
router.put('/users/:id', auth, checkRole('admin'), (req, res) => {
  const { name, department, region, role } = req.body;
  db.prepare(`
    UPDATE users SET name = ?, department = ?, region = ?, role = ?, updated_at = CURRENT_TIMESTAMP 
    WHERE id = ?
  `).run(name, department, region, role, req.params.id);
  res.json({ message: '更新成功' });
});

// 删除用户（管理员）
router.delete('/users/:id', auth, checkRole('admin'), (req, res) => {
  db.prepare('DELETE FROM users WHERE id = ?').run(req.params.id);
  res.json({ message: '删除成功' });
});

module.exports = router;
