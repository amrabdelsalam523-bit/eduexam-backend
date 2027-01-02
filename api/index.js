const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");

const authRoutes = require("../src/routes/auth");
const adminRoutes = require("../src/routes/admin");
const examRoutes = require("../src/routes/exams");

const app = express();

app.use(helmet());
app.use(express.json());

const allowedOrigins = (process.env.CORS_ORIGINS || "")
  .split(",")
  .map(origin => origin.trim())
  .filter(Boolean);

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    callback(new Error("Not allowed by CORS"));
  }
}));

app.use(rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100
}));

async function connectDB() {
  if (mongoose.connection.readyState === 1) return;

  if (!process.env.MONGODB_URI) {
    throw new Error("MONGODB_URI is missing");
  }

  await mongoose.connect(process.env.MONGODB_URI, {
    serverSelectionTimeoutMS: 5000
  });
}

// الاتصال بقاعدة البيانات قبل تشغيل مسارات الحسابات والإدارة
app.use("/api/auth", async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (error) {
    console.error("Database connection error:", error.message);
    res.status(503).json({
      status: "ERROR",
      message: "Database unavailable"
    });
  }
});

app.use("/api/admin", async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (error) {
    console.error("Database connection error:", error.message);
    res.status(503).json({
      status: "ERROR",
      message: "Database unavailable"
    });
  }
});

app.use("/api/exams", async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (error) {
    console.error("Database connection error:", error.message);

    res.status(503).json({
      status: "ERROR",
      message: "Database unavailable"
    });
  }
});

app.get("/api/health", (req, res) => {
  res.json({
    status: "OK",
    message: "EduExam API is running"
  });
});

app.use("/api/auth", authRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/exams", examRoutes);

app.get("/", (req, res) => {
  res.json({
    status: "OK",
    message: "EduExam Backend is running"
  });
});

module.exports = app;
