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

// التحقق من بيانات الاختبار
function validateExam(data) {
  if (!data.title || !data.subject || !data.grade || !data.duration) {
    return "يرجى إدخال عنوان الاختبار والمادة والصف ومدة الاختبار";
  }

  if (!Array.isArray(data.questions) || data.questions.length === 0) {
    return "يجب إضافة سؤال واحد على الأقل";
  }

  for (const question of data.questions) {
    if (
      !question.questionText ||
      !Array.isArray(question.options) ||
      question.options.length < 2 ||
      question.options.some(option => !option || !String(option).trim()) ||
      !Number.isInteger(question.correctAnswer) ||
      question.correctAnswer < 0 ||
      question.correctAnswer >= question.options.length
    ) {
      return "تأكد من صحة الأسئلة والاختيارات والإجابات الصحيحة";
    }
  }

  if (
    data.isFree === false &&
    (!Number.isFinite(Number(data.price)) || Number(data.price) <= 0)
  ) {
    return "يرجى تحديد سعر صحيح للاختبار المدفوع";
  }

  return null;
}

// إرسال إشعار للمدير
async function notifyAdmin(exam, teacher) {
  try {
    await Notification.create({
      type: "exam_added",
      title: "اختبار جديد",
      message: `قام المدرس ${teacher.name} بإضافة اختبار "${exam.title}" في مادة ${exam.subject} للصف ${exam.grade}`,
      relatedItemType: "exam",
      relatedItem: exam._id,
      teacher: teacher._id
    });
  } catch (error) {
    console.error("Notification error:", error.message);
  }
}

// إنشاء اختبار: مسودة أو منشور
router.post("/", async (req, res) => {
  try {
    const validationError = validateExam(req.body);

    if (validationError) {
      return res.status(400).json({
        status: "ERROR",
        message: validationError
      });
    }

    const free = req.body.isFree !== false;
    const status = req.body.status === "draft" ? "draft" : "published";

    const exam = await Exam.create({
      title: req.body.title,
      description: req.body.description || "",
      subject: req.body.subject,
      grade: req.body.grade,
      duration: Number(req.body.duration),
      questions: req.body.questions,
      isFree: free,
      price: free ? 0 : Number(req.body.price),
      status,
      teacher: req.user._id
    });

    if (status === "published") {
      await notifyAdmin(exam, req.user);
    }

    res.status(201).json({
      status: "OK",
      message: status === "draft"
        ? "تم حفظ الاختبار كمسودة بنجاح"
        : "تم نشر الاختبار بنجاح",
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

// عرض اختبارات المدرس بما فيها المسودات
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

// تعديل اختبار مع الحفاظ على حالته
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

    const validationError = validateExam(exam.toObject());

    if (validationError) {
      return res.status(400).json({
        message: validationError
      });
    }

    if (exam.isFree) {
      exam.price = 0;
    }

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

// نشر اختبار محفوظ كمسودة
router.post("/:id/publish", async (req, res) => {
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
        message: "الاختبار منشور بالفعل أو لا يمكن نشره"
      });
    }

    const validationError = validateExam(exam.toObject());

    if (validationError) {
      return res.status(400).json({
        message: validationError
      });
    }

    exam.status = "published";
    await exam.save();

    await notifyAdmin(exam, req.user);

    res.json({
      status: "OK",
      message: "تم نشر الاختبار بنجاح",
      exam
    });

  } catch (error) {
    console.error("Publish exam error:", error.message);

    res.status(500).json({
      message: "حدث خطأ أثناء نشر الاختبار"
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
