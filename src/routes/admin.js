const express = require("express");
const mongoose = require("mongoose");

const User = require("../models/User");
const Notification = require("../models/Notification");
const Exam = require("../models/Exam");
const Package = require("../models/Package");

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

// عرض جميع المدرسين
router.get("/teachers", async (req, res) => {
  try {
    const teachers = await User.find({
      role: "teacher"
    }).select("-password").sort({ createdAt: -1 });

    res.json({
      count: teachers.length,
      teachers
    });
  } catch (error) {
    res.status(500).json({
      message: "حدث خطأ أثناء جلب المدرسين"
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
      { status: "active" },
      { new: true, runValidators: true }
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

// رفض طلب مدرس
router.patch("/teachers/:id/reject", async (req, res) => {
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
      { status: "rejected" },
      { new: true, runValidators: true }
    ).select("-password");

    if (!teacher) {
      return res.status(404).json({
        message: "الطلب غير موجود أو تمت مراجعته"
      });
    }

    res.json({
      message: "تم رفض طلب المدرس",
      teacher
    });
  } catch (error) {
    res.status(500).json({
      message: "حدث خطأ أثناء رفض الطلب"
    });
  }
});

// إيقاف مدرس معتمد
router.patch("/teachers/:id/suspend", async (req, res) => {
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
        status: "active"
      },
      { status: "suspended" },
      { new: true, runValidators: true }
    ).select("-password");

    if (!teacher) {
      return res.status(404).json({
        message: "المدرس غير موجود أو حسابه غير نشط"
      });
    }

    res.json({
      message: "تم إيقاف حساب المدرس",
      teacher
    });
  } catch (error) {
    res.status(500).json({
      message: "حدث خطأ أثناء إيقاف الحساب"
    });
  }
});

// إعادة تفعيل مدرس موقوف
router.patch("/teachers/:id/activate", async (req, res) => {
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
        status: "suspended"
      },
      { status: "active" },
      { new: true, runValidators: true }
    ).select("-password");

    if (!teacher) {
      return res.status(404).json({
        message: "المدرس غير موجود أو حسابه غير موقوف"
      });
    }

    res.json({
      message: "تم إعادة تفعيل حساب المدرس",
      teacher
    });
  } catch (error) {
    res.status(500).json({
      message: "حدث خطأ أثناء إعادة التفعيل"
    });
  }
});

// إشعارات إضافة الاختبارات والباقات
router.get("/notifications", async (req, res) => {
  try {
    const notifications = await Notification.find()
      .populate("teacher", "name")
      .sort({ createdAt: -1 })
      .limit(50);

    const unreadCount = await Notification.countDocuments({
      isRead: false
    });

    res.json({
      count: notifications.length,
      unreadCount,
      notifications
    });
  } catch (error) {
    res.status(500).json({
      message: "حدث خطأ أثناء جلب الإشعارات"
    });
  }
});

// عرض تفاصيل اختبار للإدارة
router.get("/exams/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        message: "رقم الاختبار غير صحيح"
      });
    }

    const exam = await Exam.findById(id)
      .populate("teacher", "name email phone");

    if (!exam) {
      return res.status(404).json({
        message: "الاختبار غير موجود"
      });
    }

    res.json({ exam });
  } catch (error) {
    res.status(500).json({
      message: "حدث خطأ أثناء جلب تفاصيل الاختبار"
    });
  }
});

// حذف اختبار بواسطة الإدارة
router.delete("/exams/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        message: "رقم الاختبار غير صحيح"
      });
    }

    const exam = await Exam.findByIdAndDelete(id);

    if (!exam) {
      return res.status(404).json({
        message: "الاختبار غير موجود"
      });
    }

    // إزالة الاختبار من جميع الباقات
    await Package.updateMany(
      { exams: id },
      { $pull: { exams: id } }
    );

    // حذف إشعارات الاختبار
    await Notification.deleteMany({
      relatedItem: id,
      relatedItemType: "exam"
    });

    res.json({
      message: "تم حذف الاختبار بنجاح"
    });

  } catch (error) {
    res.status(500).json({
      message: "حدث خطأ أثناء حذف الاختبار"
    });
  }
});

// عرض تفاصيل باقة للإدارة
router.get("/packages/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        message: "رقم الباقة غير صحيح"
      });
    }

    const packageData = await Package.findById(id)
      .populate("teacher", "name email phone")
      .populate("exams");

    if (!packageData) {
      return res.status(404).json({
        message: "الباقة غير موجودة"
      });
    }

    res.json({
      package: packageData
    });
  } catch (error) {
    res.status(500).json({
      message: "حدث خطأ أثناء جلب تفاصيل الباقة"
    });
  }
});

// حذف باقة بواسطة الإدارة
router.delete("/packages/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        message: "رقم الباقة غير صحيح"
      });
    }

    const packageData = await Package.findByIdAndDelete(id);

    if (!packageData) {
      return res.status(404).json({
        message: "الباقة غير موجودة"
      });
    }

    // حذف إشعارات الباقة
    await Notification.deleteMany({
      relatedItem: id,
      relatedItemType: "package"
    });

    res.json({
      message: "تم حذف الباقة بنجاح"
    });

  } catch (error) {
    res.status(500).json({
      message: "حدث خطأ أثناء حذف الباقة"
    });
  }
});
// حذف إشعار بواسطة الإدارة
router.delete("/notifications/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        message: "رقم الإشعار غير صحيح"
      });
    }

    const notification = await Notification.findByIdAndDelete(id);

    if (!notification) {
      return res.status(404).json({
        message: "الإشعار غير موجود"
      });
    }

    res.json({
      message: "تم حذف الإشعار بنجاح"
    });

  } catch (error) {
    res.status(500).json({
      message: "حدث خطأ أثناء حذف الإشعار"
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
