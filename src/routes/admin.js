const express = require("express");
const mongoose = require("mongoose");
const User = require("../models/User");
const protect = require("../middleware/auth");
const adminOnly = require("../middleware/admin");

const router = express.Router();

// حماية جميع مسارات الإدارة
router.use(protect, adminOnly);

// عرض طلبات المدرسين المنتظرين
router.get("/teachers/pending", async (req, res) => {
  try {
    const teachers = await User.find({
      role: "teacher",
      status: "pending"
    }).select("-password").sort({ createdAt: -1 });

    res.json({
      count: teachers.length,
      teachers
    });

  } catch (error) {
    res.status(500).json({
      message: "حدث خطأ أثناء جلب طلبات المدرسين"
    });
  }
});

// الموافقة على مدرس
router.patch("/teachers/:id/approve", async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        message: "رقم الحساب غير صحيح"
      });
    }

    const teacher = await User.findOneAndUpdate(
      {
        _id: id,
        role: "teacher",
        status: "pending"
      },
      {
        status: "active"
      },
      {
        new: true
      }
    ).select("-password");

    if (!teacher) {
      return res.status(404).json({
        message: "المدرس غير موجود أو تمت مراجعة طلبه"
      });
    }

    res.json({
      message: "تم اعتماد المدرس بنجاح",
      teacher
    });

  } catch (error) {
    res.status(500).json({
      message: "حدث خطأ أثناء اعتماد المدرس"
    });
  }
});

// إحصائيات المنصة
router.get("/stats", async (req, res) => {
  try {
    const pendingTeachers = await User.countDocuments({
      role: "teacher",
      status: "pending"
    });

    const approvedTeachers = await User.countDocuments({
      role: "teacher",
      status: "active"
    });

    const students = await User.countDocuments({
      role: "student"
    });

    res.json({
      pendingTeachers,
      approvedTeachers,
      students
    });

  } catch (error) {
    res.status(500).json({
      message: "تعذر تحميل الإحصائيات"
    });
  }
});

module.exports = router;
