function adminOnly(req, res, next) {
  if (!req.user) {
    return res.status(401).json({
      message: "يجب تسجيل الدخول أولاً"
    });
  }

  if (req.user.role !== "admin") {
    return res.status(403).json({
      message: "غير مسموح لك بالوصول إلى لوحة الإدارة"
    });
  }

  next();
}

module.exports = adminOnly;
