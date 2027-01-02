const express = require("express");
const mongoose = require("mongoose");
const Exam = require("../models/Exam");
const Notification = require("../models/Notification");
const protect = require("../middleware/auth");

const router = express.Router();

// التأكد أن الحساب مدرس
router.use(protect, (req, res, next) => {
  if (req.user.role !== "teacher") {
    return res.status(403).json({
      status: "ERROR",
      message: "هذه الخدمة مخصصة للمدرسين فقط"
    });
  }

  next();
});

// إنشاء اختبار ونشره مباشرة
router.post("/", async (req, res) => {
  try {
    const {
      title,
      description,
      subject,
      grade,
      duration,
      questions,
      price,
      isFree
    } = req.body;

    if (!title || !subject || !grade || !duration) {
      return res.status(400).json({
        message: "يرجى إدخال عنوان الاختبار والمادة والصف ومدة الاختبار"
      });
    }

    if (!Array.isArray(questions) || questions.length === 0) {
      return res.status(400).json({
        message: "يجب إضافة سؤال واحد على الأقل"
      });
    }

    for (const question of questions) {
      if (
        !question.questionText ||
        !Array.isArray(question.options) ||
        question.options.length < 2 ||
        !Number.isInteger(question.correctAnswer) ||
        question.correctAnswer < 0 ||
        question.correctAnswer >= question.options.length
      ) {
        return res.status(400).json({
          message: "تأكد من صحة الأسئلة والاختيارات والإجابات الصحيحة"
        });
      }
    }

    const free = isFree !== false;

    if (!free && (!Number.isFinite(Number(price)) || Number(price) <= 0)) {
      return res.status(400).json({
        message: "يرجى تحديد سعر صحيح للاختبار المدفوع"
      });
    }

    const exam = await Exam.create({
      title,
      description: description || "",
      subject,
      grade,
      duration: Number(duration),
      questions,
      isFree: free,
      price: free ? 0 : Number(price),
      status: "published",
      teacher: req.user._id
    });

    // إرسال إشعار للمدير
    try {
      await Notification.create({
        type: "exam_added",
        title: "اختبار جديد",
        message: `قام المدرس ${req.user.name} بإضافة اختبار "${exam.title}" في مادة ${exam.subject} للصف ${exam.grade}`,
        relatedItemType: "exam",
        relatedItem: exam._id,
        teacher: req.user._id
      });
    } catch (notificationError) {
      console.error("Notification error:", notificationError.message);
    }

    res.status(201).json({
      status: "OK",
      message: "تم نشر الاختبار بنجاح",
      exam
    });

  } catch (error) {
    console.error("Create exam error:", error.message);

    res.status(500).json({
      status: "ERROR",
      message: "حدث خطأ أثناء إنشاء الاختبار"
    });
  }
});

// عرض اختبارات المدرس
router.get("/", async (req, res) => {
  try {
    const exams = await Exam.find({
      teacher: req.user._id
    }).sort({ createdAt: -1 });

    res.json({
      status: "OK",
      count: exams.length,
      exams
    });

  } catch (error) {
    res.status(500).json({
      message: "تعذر تحميل الاختبارات"
    });
  }
});

// عرض اختبار معين
router.get("/:id", async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        message: "معرف الاختبار غير صحيح"
      });
    }

    const exam = await Exam.findOne({
      _id: req.params.id,
      teacher: req.user._id
    });

    if (!exam) {
      return res.status(404).json({
        message: "الاختبار غير موجود"
      });
    }

    res.json({
      status: "OK",
      exam
    });

  } catch (error) {
    res.status(500).json({
      message: "تعذر تحميل الاختبار"
    });
  }
});

// تعديل اختبار المدرس
router.patch("/:id", async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        message: "معرف الاختبار غير صحيح"
      });
    }

    const exam = await Exam.findOne({
      _id: req.params.id,
      teacher: req.user._id
    });

    if (!exam) {
      return res.status(404).json({
        message: "الاختبار غير موجود"
      });
    }

    const allowedFields = [
      "title",
      "description",
      "subject",
      "grade",
      "duration",
      "questions",
      "price",
      "isFree"
    ];

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        exam[field] = req.body[field];
      }
    }

    if (exam.isFree) {
      exam.price = 0;
    } else if (
      !Number.isFinite(Number(exam.price)) ||
      Number(exam.price) <= 0
    ) {
      return res.status(400).json({
        message: "يرجى تحديد سعر صحيح للاختبار المدفوع"
      });
    }

    if (!Array.isArray(exam.questions) || exam.questions.length === 0) {
      return res.status(400).json({
        message: "يجب إضافة سؤال واحد على الأقل"
      });
    }

    for (const question of exam.questions) {
      if (
        !question.questionText ||
        !Array.isArray(question.options) ||
        question.options.length < 2 ||
        !Number.isInteger(question.correctAnswer) ||
        question.correctAnswer < 0 ||
        question.correctAnswer >= question.options.length
      ) {
        return res.status(400).json({
          message: "تأكد من صحة الأسئلة والاختيارات والإجابات الصحيحة"
        });
      }
    }

    exam.status = "published";

    await exam.save();

    res.json({
      status: "OK",
      message: "تم تحديث الاختبار بنجاح",
      exam
    });

  } catch (error) {
    console.error("Update exam error:", error.message);

    res.status(500).json({
      message: "حدث خطأ أثناء تعديل الاختبار"
    });
  }
});

// حذف اختبار محفوظ كمسودة فقط
router.delete("/:id", async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        message: "معرف الاختبار غير صحيح"
      });
    }

    const exam = await Exam.findOne({
      _id: req.params.id,
      teacher: req.user._id
    });

    if (!exam) {
      return res.status(404).json({
        message: "الاختبار غير موجود"
      });
    }

    if (exam.status !== "draft") {
      return res.status(400).json({
        message: "يمكن حذف الاختبارات المحفوظة كمسودة فقط"
      });
    }

    await exam.deleteOne();

    res.json({
      status: "OK",
      message: "تم حذف الاختبار"
    });

  } catch (error) {
    res.status(500).json({
      message: "حدث خطأ أثناء حذف الاختبار"
    });
  }
});

module.exports = router;
