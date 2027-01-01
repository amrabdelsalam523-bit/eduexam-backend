const jwt = require("jsonwebtoken");
const User = require("../models/User");

async function protect(req, res, next) {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        message: "يجب تسجيل الدخول أولاً"
      });
    }

    const token = authHeader.split(" ")[1];

    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET
    );

    const user = await User.findById(decoded.id).select("-password");

    if (!user || user.status !== "active") {
      return res.status(401).json({
        message: "الحساب غير صالح أو غير نشط"
      });
    }

    req.user = user;
    next();

  } catch (error) {
    return res.status(401).json({
      message: "جلسة الدخول غير صالحة أو انتهت"
    });
  }
}

module.exports = protect;
