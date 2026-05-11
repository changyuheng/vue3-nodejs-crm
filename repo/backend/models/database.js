const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');

// 数据库路径（Docker环境使用/app/db，本地开发使用相对路径）
const isDocker = fs.existsSync('/app/db');
const dbDir = isDocker ? '/app/db' : path.join(__dirname, '..', 'db');

// 确保数据库目录存在
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

const dbPath = path.join(dbDir, 'crm.db');
const db = new Database(dbPath);

// 启用外键约束
db.pragma('foreign_keys = ON');

// 创建表
const initDatabase = () => {
  // 用户表（业务员/管理员）
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      name TEXT NOT NULL,
      department TEXT,
      region TEXT,
      role TEXT DEFAULT 'sales',
      status INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 客户分类表
  db.exec(`
    CREATE TABLE IF NOT EXISTS customer_categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      sort_order INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 客户档案表
  db.exec(`
    CREATE TABLE IF NOT EXISTS customers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      company_name TEXT NOT NULL,
      contact_person TEXT,
      phone TEXT,
      industry TEXT,
      category_id INTEGER,
      cooperation_status TEXT DEFAULT '潜在客户',
      follow_progress TEXT DEFAULT '初步接触',
      sales_id INTEGER,
      images TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (category_id) REFERENCES customer_categories(id),
      FOREIGN KEY (sales_id) REFERENCES users(id)
    )
  `);

  // 客户跟进记录表
  db.exec(`
    CREATE TABLE IF NOT EXISTS follow_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_id INTEGER NOT NULL,
      sales_id INTEGER NOT NULL,
      follow_method TEXT,
      content TEXT,
      next_visit_date DATE,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (customer_id) REFERENCES customers(id),
      FOREIGN KEY (sales_id) REFERENCES users(id)
    )
  `);

  // 商机表
  db.exec(`
    CREATE TABLE IF NOT EXISTS opportunities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_id INTEGER NOT NULL,
      sales_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      amount REAL,
      status TEXT DEFAULT 'pending',
      reject_reason TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (customer_id) REFERENCES customers(id),
      FOREIGN KEY (sales_id) REFERENCES users(id)
    )
  `);

  // 合同表
  db.exec(`
    CREATE TABLE IF NOT EXISTS contracts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_id INTEGER NOT NULL,
      sales_id INTEGER NOT NULL,
      contract_no TEXT UNIQUE,
      amount REAL,
      start_date DATE,
      end_date DATE,
      status TEXT DEFAULT '有效',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (customer_id) REFERENCES customers(id),
      FOREIGN KEY (sales_id) REFERENCES users(id)
    )
  `);

  // 操作日志表
  db.exec(`
    CREATE TABLE IF NOT EXISTS operation_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      action TEXT,
      module TEXT,
      detail TEXT,
      ip TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);

  // 系统设置表
  db.exec(`
    CREATE TABLE IF NOT EXISTS system_settings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      key TEXT UNIQUE NOT NULL,
      value TEXT,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 初始化默认数据
  initDefaultData();
  
  console.log(`数据库初始化完成，路径: ${dbPath}`);
};

// 初始化默认数据
const initDefaultData = () => {
  // 检查是否已有管理员
  const adminExists = db.prepare('SELECT id FROM users WHERE role = ?').get('admin');
  
  if (!adminExists) {
    // 创建默认管理员
    const hashedPassword = bcrypt.hashSync('admin123', 10);
    db.prepare(`
      INSERT INTO users (username, password, name, department, role, status)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run('admin', hashedPassword, '系统管理员', '管理部', 'admin', 1);

    // 创建示例业务员
    const salesPassword = bcrypt.hashSync('123456', 10);
    db.prepare(`
      INSERT INTO users (username, password, name, department, region, role, status)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run('sales01', salesPassword, '张三', '销售一部', '华东区', 'sales', 1);
    
    db.prepare(`
      INSERT INTO users (username, password, name, department, region, role, status)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run('manager01', salesPassword, '李四', '销售部', '全国', 'manager', 1);
  }

  // 初始化客户分类
  const categoryExists = db.prepare('SELECT id FROM customer_categories').get();
  if (!categoryExists) {
    const categories = [
      { name: '政企客户', sort_order: 1 },
      { name: '个人散户', sort_order: 2 },
      { name: '渠道代理', sort_order: 3 },
      { name: '合作商户', sort_order: 4 }
    ];
    categories.forEach(cat => {
      db.prepare('INSERT INTO customer_categories (name, sort_order) VALUES (?, ?)').run(cat.name, cat.sort_order);
    });
  }

  // 初始化系统设置
  const settingExists = db.prepare('SELECT id FROM system_settings').get();
  if (!settingExists) {
    const settings = [
      { key: 'company_name', value: 'CRM客户管理系统' },
      { key: 'visit_warning_days', value: '30' },
      { key: 'contract_warning_days', value: '30' }
    ];
    settings.forEach(s => {
      db.prepare('INSERT INTO system_settings (key, value) VALUES (?, ?)').run(s.key, s.value);
    });
  }

  // 初始化示例数据
  initSampleData();
};

// 初始化示例数据
const initSampleData = () => {
  const customerCount = db.prepare('SELECT COUNT(*) as count FROM customers').get().count;
  if (customerCount > 0) return;

  const insertCustomer = db.prepare(`
    INSERT INTO customers (company_name, contact_person, phone, industry, category_id, cooperation_status, follow_progress, sales_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertFollow = db.prepare(`
    INSERT INTO follow_records (customer_id, sales_id, follow_method, content, next_visit_date, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const insertOpportunity = db.prepare(`
    INSERT INTO opportunities (customer_id, sales_id, title, amount, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const insertContract = db.prepare(`
    INSERT INTO contracts (customer_id, sales_id, contract_no, amount, start_date, end_date, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const customers = [
    { company_name: '华为技术有限公司', contact_person: '王经理', phone: '13800138001', industry: '信息技术', category_id: 1, cooperation_status: '成交客户', follow_progress: '已成交', sales_id: 2 },
    { company_name: '阿里巴巴集团', contact_person: '李总', phone: '13800138002', industry: '电子商务', category_id: 1, cooperation_status: '成交客户', follow_progress: '已成交', sales_id: 2 },
    { company_name: '腾讯科技', contact_person: '张总监', phone: '13800138003', industry: '信息技术', category_id: 1, cooperation_status: '意向客户', follow_progress: '商务谈判', sales_id: 3 },
    { company_name: '中国工商银行', contact_person: '赵行长', phone: '13800138004', industry: '金融', category_id: 1, cooperation_status: '成交客户', follow_progress: '已成交', sales_id: 2 },
    { company_name: '中国移动通信', contact_person: '刘经理', phone: '13800138005', industry: '通信', category_id: 1, cooperation_status: '意向客户', follow_progress: '需求确认', sales_id: 3 },
    { company_name: '京东集团', contact_person: '陈总', phone: '13800138006', industry: '电子商务', category_id: 1, cooperation_status: '潜在客户', follow_progress: '初步接触', sales_id: 2 },
    { company_name: '王先生个人', contact_person: '王先生', phone: '13900139001', industry: '个人', category_id: 2, cooperation_status: '潜在客户', follow_progress: '初步接触', sales_id: 2 },
    { company_name: '李女士个人', contact_person: '李女士', phone: '13900139002', industry: '个人', category_id: 2, cooperation_status: '意向客户', follow_progress: '跟进中', sales_id: 3 },
    { company_name: '深圳科技代理有限公司', contact_person: '周经理', phone: '13700137001', industry: '信息技术', category_id: 3, cooperation_status: '成交客户', follow_progress: '已成交', sales_id: 2 },
    { company_name: '广州商贸代理公司', contact_person: '吴总', phone: '13700137002', industry: '商贸', category_id: 3, cooperation_status: '意向客户', follow_progress: '需求确认', sales_id: 3 },
    { company_name: '万达商业管理集团', contact_person: '孙经理', phone: '13600136001', industry: '房地产', category_id: 4, cooperation_status: '成交客户', follow_progress: '已成交', sales_id: 2 },
    { company_name: '苏宁易购集团', contact_person: '郑总', phone: '13600136002', industry: '零售', category_id: 4, cooperation_status: '潜在客户', follow_progress: '初步接触', sales_id: 3 }
  ];

  const transaction = db.transaction(() => {
    customers.forEach(c => insertCustomer.run(c.company_name, c.contact_person, c.phone, c.industry, c.category_id, c.cooperation_status, c.follow_progress, c.sales_id));

    // 跟进记录
    const follows = [
      { customer_id: 1, sales_id: 2, follow_method: '上门拜访', content: '与王经理讨论了新一期合作方案，对方表示有兴趣', next_visit_date: '2026-06-01', created_at: '2026-05-01 10:00:00' },
      { customer_id: 1, sales_id: 2, follow_method: '电话沟通', content: '确认合作细节，发送合同草案', next_visit_date: '2026-06-15', created_at: '2026-05-10 14:00:00' },
      { customer_id: 2, sales_id: 2, follow_method: '微信沟通', content: '李总确认续约意向，安排下周面谈', next_visit_date: '2026-05-20', created_at: '2026-05-08 09:00:00' },
      { customer_id: 3, sales_id: 3, follow_method: '上门拜访', content: '张总监介绍了云服务需求，预算约50万', next_visit_date: '2026-05-25', created_at: '2026-05-05 11:00:00' },
      { customer_id: 4, sales_id: 2, follow_method: '电话沟通', content: '赵行长确认续约，合同金额200万', next_visit_date: '2026-06-10', created_at: '2026-04-28 16:00:00' },
      { customer_id: 5, sales_id: 3, follow_method: '邮件沟通', content: '发送产品方案给刘经理，等待反馈', next_visit_date: '2026-05-30', created_at: '2026-05-03 10:00:00' },
      { customer_id: 9, sales_id: 2, follow_method: '上门拜访', content: '周经理确认代理合作，签订代理协议', next_visit_date: '2026-06-05', created_at: '2026-04-25 14:00:00' },
      { customer_id: 11, sales_id: 2, follow_method: '电话沟通', content: '孙经理反馈系统运行良好，考虑二期扩展', next_visit_date: '2026-06-20', created_at: '2026-05-07 15:00:00' }
    ];
    follows.forEach(f => insertFollow.run(f.customer_id, f.sales_id, f.follow_method, f.content, f.next_visit_date, f.created_at));

    // 商机
    const opportunities = [
      { customer_id: 3, sales_id: 3, title: '腾讯云服务采购项目', amount: 500000, status: 'approved', created_at: '2026-05-05 11:00:00' },
      { customer_id: 5, sales_id: 3, title: '中国移动通信系统升级', amount: 800000, status: 'pending', created_at: '2026-05-10 09:00:00' },
      { customer_id: 6, sales_id: 2, title: '京东物流管理系统', amount: 300000, status: 'pending', created_at: '2026-05-09 10:00:00' },
      { customer_id: 10, sales_id: 3, title: '广州商贸ERP系统', amount: 150000, status: 'rejected', reject_reason: '预算不足，暂停项目', created_at: '2026-04-20 14:00:00' }
    ];
    opportunities.forEach(o => insertOpportunity.run(o.customer_id, o.sales_id, o.title, o.amount, o.status, o.created_at));

    // 合同
    const contracts = [
      { customer_id: 1, sales_id: 2, contract_no: 'HT-2026-001', amount: 500000, start_date: '2026-01-01', end_date: '2026-12-31', status: '有效', created_at: '2026-01-01 10:00:00' },
      { customer_id: 2, sales_id: 2, contract_no: 'HT-2026-002', amount: 350000, start_date: '2026-03-01', end_date: '2027-02-28', status: '有效', created_at: '2026-03-01 10:00:00' },
      { customer_id: 4, sales_id: 2, contract_no: 'HT-2026-003', amount: 2000000, start_date: '2026-02-01', end_date: '2027-01-31', status: '有效', created_at: '2026-02-01 10:00:00' },
      { customer_id: 9, sales_id: 2, contract_no: 'HT-2026-004', amount: 120000, start_date: '2026-04-01', end_date: '2027-03-31', status: '有效', created_at: '2026-04-01 10:00:00' },
      { customer_id: 11, sales_id: 2, contract_no: 'HT-2026-005', amount: 680000, start_date: '2025-06-01', end_date: '2026-05-31', status: '有效', created_at: '2025-06-01 10:00:00' }
    ];
    contracts.forEach(c => insertContract.run(c.customer_id, c.sales_id, c.contract_no, c.amount, c.start_date, c.end_date, c.status, c.created_at));
  });

  transaction();
  console.log('示例数据初始化完成');
};

module.exports = { db, initDatabase };
