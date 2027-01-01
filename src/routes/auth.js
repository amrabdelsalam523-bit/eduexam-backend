const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const protect = require("../middleware/auth");

const router = express.Router();

// اختبار مسارات الحسابات
router.get("/test", (req, res) => {
  res.json({
    status: "OK",
    message: "Auth routes are working"
  });
});

// إنشاء حساب
router.post("/register", async (req, res) => {
  try {
    const { name, email, phone, password, role } = req.body;

    if (!name || !email || !phone || !password) {
      return res.status(400).json({
        message: "يرجى إدخال جميع البيانات المطلوبة"
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        message: "كلمة المرور يجب ألا تقل عن 8 أحرف"
      });
    }

    if (role && !["student", "teacher"].includes(role)) {
      return res.status(400).json({
        message: "نوع الحساب غير صحيح"
      });
    }

    const normalizedEmail = email.toLowerCase().trim();

    const existingUser = await User.findOne({
      email: normalizedEmail
    });

    if (existingUser) {
      return res.status(409).json({
        message: "البريد الإلكتروني مسجل بالفعل"
      });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      phone: phone.trim(),
      password: hashedPassword,
      role: role || "student",
      status: role === "teacher" ? "pending" : "active"
    });

    res.status(201).json({
      message: "تم إنشاء الحساب بنجاح",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        status: user.status
      }
    });

  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "حدث خطأ أثناء إنشاء الحساب"
    });
  }
});

// تسجيل الدخول
router.post("/login", async (req, res) => {
  try {
    const { identity, password } = req.body;

    if (!identity || !password) {
      return res.status(400).json({
        message: "أدخل البريد الإلكتروني أو رقم الهاتف وكلمة المرور"
      });
    }

    const loginIdentity = identity.trim();

    const user = await User.findOne({
      $or: [
        { email: loginIdentity.toLowerCase() },
        { phone: loginIdentity }
      ]
    });

    if (!user) {
      return res.status(401).json({
        message: "بيانات الدخول غير صحيحة"
      });
    }

    const validPassword = await bcrypt.compare(
      password,
      user.password
    );

    if (!validPassword) {
      return res.status(401).json({
        message: "بيانات الدخول غير صحيحة"
      });
    }

    if (user.status === "pending") {
      return res.status(403).json({
        message: "حسابك في انتظار موافقة الإدارة"
      });
    }

    if (user.status === "suspended") {
      return res.status(403).json({
        message: "حسابك موقوف"
      });
    }

    if (!process.env.JWT_SECRET) {
      throw new Error("JWT_SECRET is missing");
    }

    const token = jwt.sign(
      {
        id: user._id,
        role: user.role
      },
      process.env.JWT_SECRET,
      {
        expiresIn: process.env.JWT_EXPIRES_IN || "7d"
      }
    );

    res.json({
      message: "تم تسجيل الدخول بنجاح",
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        status: user.status
      }
    });

  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "حدث خطأ أثناء تسجيل الدخول"
    });
  }
});
// بيانات المستخدم الحالي
router.get("/me", protect, (req, res) => {
  res.json({
    user: {
      id: req.user._id,
      name: req.user.name,
      email: req.user.email,
      phone: req.user.phone,
      role: req.user.role,
      status: req.user.status
    }
  });
});

module.exports = router;
