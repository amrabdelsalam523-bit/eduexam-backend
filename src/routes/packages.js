const express = require("express");
const mongoose = require("mongoose");

const Package = require("../models/Package");
const Exam = require("../models/Exam");
const Notification = require("../models/Notification");
const { protect } = require("../middleware/auth");

const router = express.Router();

router.use(protect);

// التأكد أن الحساب مدرس
router.use((req, res, next) => {
  if (req.user.role !== "teacher") {
    return res.status(403).json({
      status: "ERROR",
      message: "غير مسموح، هذه الخدمة للمدرسين فقط"
    });
  }

  next();
});

// التحقق من الاختبارات التابعة للمدرس
async function validateExams(examIds, teacherId) {
  if (!Array.isArray(examIds)) return false;

  for (const id of examIds) {
    if (!mongoose.Types.ObjectId.isValid(id)) return false;
  }

  const count = await Exam.countDocuments({
    _id: { $in: examIds },
    teacher: teacherId
  });

  return count === examIds.length;
}

// إنشاء باقة جديدة
router.post("/", async (req, res) => {
  try {
    const {
      title,
      description,
      subject,
      grade,
      isFree,
      price,
      exams,
      weeklyAssignments
    } = req.body;

    if (!title || !subject || !grade) {
      return res.status(400).json({
        status: "ERROR",
        message: "يرجى إدخال اسم الباقة والمادة والصف"
      });
    }

    const selectedExams = exams || [];

    const validExams = await validateExams(
      selectedExams,
      req.user._id
    );

    if (!validExams) {
      return res.status(400).json({
        status: "ERROR",
        message: "يوجد اختبار غير صحيح أو لا يتبع حسابك"
      });
    }

    const free = isFree !== false;
    const packagePrice = free ? 0 : Number(price);

    if (!free && (!Number.isFinite(packagePrice) || packagePrice <= 0)) {
      return res.status(400).json({
        status: "ERROR",
        message: "يرجى إدخال سعر صحيح للباقة"
      });
    }

    const newPackage = await Package.create({
      title,
      description: description || "",
      subject,
      grade,
      isFree: free,
      price: packagePrice,
      exams: selectedExams,
      weeklyAssignments: weeklyAssignments || [],
      status: "published",
      teacher: req.user._id
    });

    try {
      await Notification.create({
        type: "package_added",
        title: "باقة جديدة",
        message: `قام المدرس ${req.user.name} بإضافة باقة: ${title}`,
        relatedItemType: "package",
        relatedItem: newPackage._id,
        teacher: req.user._id
      });
    } catch (notificationError) {
      console.error("Notification error:", notificationError.message);
    }

    res.status(201).json({
      status: "OK",
      message: "تم نشر الباقة بنجاح",
      package: newPackage
    });

  } catch (error) {
    console.error(error);

    res.status(500).json({
      status: "ERROR",
      message: "حدث خطأ أثناء إنشاء الباقة",
      error: error.message
    });
  }
});

// عرض باقات المدرس
router.get("/", async (req, res) => {
  try {
    const packages = await Package.find({
      teacher: req.user._id
    })
      .populate("exams", "title subject grade")
      .sort({ createdAt: -1 });

    res.json({
      status: "OK",
      packages
    });

  } catch (error) {
    res.status(500).json({
      status: "ERROR",
      message: "تعذر تحميل الباقات"
    });
  }
});

// عرض باقة محددة
router.get("/:id", async (req, res) => {
  try {
    const item = await Package.findOne({
      _id: req.params.id,
      teacher: req.user._id
    }).populate("exams", "title subject grade");

    if (!item) {
      return res.status(404).json({
        status: "ERROR",
        message: "الباقة غير موجودة"
      });
    }

    res.json({
      status: "OK",
      package: item
    });

  } catch (error) {
    res.status(500).json({
      status: "ERROR",
      message: "حدث خطأ أثناء تحميل الباقة"
    });
  }
});

// تعديل باقة
router.patch("/:id", async (req, res) => {
  try {
    const item = await Package.findOne({
      _id: req.params.id,
      teacher: req.user._id
    });

    if (!item) {
      return res.status(404).json({
        status: "ERROR",
        message: "الباقة غير موجودة"
      });
    }

    const {
      title,
      description,
      subject,
      grade,
      isFree,
      price,
      exams,
      weeklyAssignments
    } = req.body;

    if (exams !== undefined) {
      const validExams = await validateExams(
        exams,
        req.user._id
      );

      if (!validExams) {
        return res.status(400).json({
          status: "ERROR",
          message: "يوجد اختبار غير صحيح أو لا يتبع حسابك"
        });
      }

      item.exams = exams;
    }

    if (title !== undefined) item.title = title;
    if (description !== undefined) item.description = description;
    if (subject !== undefined) item.subject = subject;
    if (grade !== undefined) item.grade = grade;

    if (weeklyAssignments !== undefined) {
      item.weeklyAssignments = weeklyAssignments;
    }

    if (isFree !== undefined) {
      item.isFree = isFree;
    }

    if (item.isFree) {
      item.price = 0;
    } else if (price !== undefined) {
      const newPrice = Number(price);

      if (!Number.isFinite(newPrice) || newPrice <= 0) {
        return res.status(400).json({
          status: "ERROR",
          message: "يرجى إدخال سعر صحيح للباقة"
        });
      }

      item.price = newPrice;
    } else if (item.price <= 0) {
      return res.status(400).json({
        status: "ERROR",
        message: "يرجى إدخال سعر صحيح للباقة"
      });
    }

    item.status = "published";

    await item.save();

    res.json({
      status: "OK",
      message: "تم تعديل الباقة بنجاح",
      package: item
    });

  } catch (error) {
    console.error(error);

    res.status(500).json({
      status: "ERROR",
      message: "حدث خطأ أثناء تعديل الباقة",
      error: error.message
    });
  }
});

// حذف باقة
router.delete("/:id", async (req, res) => {
  try {
    const item = await Package.findOneAndDelete({
      _id: req.params.id,
      teacher: req.user._id
    });

    if (!item) {
      return res.status(404).json({
        status: "ERROR",
        message: "الباقة غير موجودة"
      });
    }

    res.json({
      status: "OK",
      message: "تم حذف الباقة"
    });

  } catch (error) {
    res.status(500).json({
      status: "ERROR",
      message: "حدث خطأ أثناء حذف الباقة"
    });
  }
});

module.exports = router;
