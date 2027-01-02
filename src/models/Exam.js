const mongoose = require("mongoose");

const questionSchema = new mongoose.Schema({
  questionText: {
    type: String,
    required: true,
    trim: true
  },

  options: {
    type: [String],
    required: true,
    validate: {
      validator: value => value.length >= 2,
      message: "يجب إضافة اختيارين على الأقل"
    }
  },

  correctAnswer: {
    type: Number,
    required: true,
    min: 0
  },

  points: {
    type: Number,
    default: 1,
    min: 1
  }
});

const examSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true
    },

    description: {
      type: String,
      default: ""
    },

    subject: {
      type: String,
      required: true
    },

    grade: {
      type: String,
      required: true
    },

    duration: {
      type: Number,
      required: true,
      min: 1
    },

    questions: {
      type: [questionSchema],
      default: []
    },

    price: {
      type: Number,
      default: 0,
      min: 0
    },

    isFree: {
      type: Boolean,
      default: true
    },

    status: {
      type: String,
      enum: ["draft", "pending", "published", "rejected"],
      default: "draft"
    },

    teacher: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model("Exam", examSchema);
