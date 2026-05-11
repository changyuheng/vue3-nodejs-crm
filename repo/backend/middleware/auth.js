const jwt = require('jsonwebtoken');
const JWT_SECRET = 'crm_jwt_secret_key_2024';

const auth = (req, res, next) => {
  const token = req.headers.authorization?.replace('Bearer ', '');
  
  if (!token) {
    return res.status(401).json({ message: '未登录或登录已过期' });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (error) {
    return res.status(401).json({ message: 'token无效' });
  }
};

// 角色权限检查
const checkRole = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ message: '无权限访问' });
    }
    next();
  };
};

module.exports = { auth, checkRole, JWT_SECRET };
