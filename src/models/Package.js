const mongoose = require("mongoose");

const weeklyAssignmentSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true
  },

  description: {
    type: String,
    default: ""
  },

  weekNumber: {
    type: Number,
    required: true,
    min: 1
  },

  dueDate: {
    type: Date,
    default: null
  }
});

const packageSchema = new mongoose.Schema(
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

    isFree: {
      type: Boolean,
      default: true
    },

    price: {
      type: Number,
      default: 0,
      min: 0
    },

    exams: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: "Exam"
    }],

    weeklyAssignments: {
      type: [weeklyAssignmentSchema],
      default: []
    },

    status: {
      type: String,
      enum: ["draft", "published"],
      default: "published"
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

module.exports = mongoose.model("Package", packageSchema);
