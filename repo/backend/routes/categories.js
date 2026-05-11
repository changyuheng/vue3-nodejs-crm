const express = require('express');
const { db } = require('../models/database');
const { auth, checkRole } = require('../middleware/auth');

const router = express.Router();

// 获取所有分类
router.get('/', auth, (req, res) => {
  const categories = db.prepare(`
    SELECT cc.*, COUNT(c.id) as customer_count 
    FROM customer_categories cc 
    LEFT JOIN customers c ON cc.id = c.category_id 
    GROUP BY cc.id 
    ORDER BY cc.sort_order
  `).all();
  res.json(categories);
});

// 创建分类
router.post('/', auth, checkRole('admin', 'manager'), (req, res) => {
  const { name, sort_order } = req.body;
  const result = db.prepare('INSERT INTO customer_categories (name, sort_order) VALUES (?, ?)').run(name, sort_order || 0);
  res.json({ id: result.lastInsertRowid, message: '创建成功' });
});

// 更新分类
router.put('/:id', auth, checkRole('admin', 'manager'), (req, res) => {
  const { name, sort_order } = req.body;
  db.prepare('UPDATE customer_categories SET name = ?, sort_order = ? WHERE id = ?').run(name, sort_order, req.params.id);
  res.json({ message: '更新成功' });
});

// 删除分类
router.delete('/:id', auth, checkRole('admin', 'manager'), (req, res) => {
  const customers = db.prepare('SELECT id FROM customers WHERE category_id = ?').get(req.params.id);
  if (customers) {
    return res.status(400).json({ message: '该分类下有客户，无法删除' });
  }
  db.prepare('DELETE FROM customer_categories WHERE id = ?').run(req.params.id);
  res.json({ message: '删除成功' });
});

module.exports = router;
