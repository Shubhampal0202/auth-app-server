require("dotenv").config();
const express = require("express");
const cookieParser = require("cookie-parser");
const { connectDb } = require("./config/dbConnect");
const cors = require("cors");
require("./cron/deleteUsersCron");

const app = express();
const PORT = process.env.PORT;
const userRouter = require("./routes/userRoutes");
app.use(express.json());
app.use(cookieParser());
app.use(
  cors({
    origin: [
      "http://localhost:5173",
      "https://auth-app-client-kohl.vercel.app",
    ],
    credentials: true,
  }),
);
app.use("/api/v1", userRouter);
connectDb()
  .then(() => {
    console.log("Database connected successfully");
    app.listen(PORT, () => {
      console.log(`Server is running at PORT ${PORT}`);
    });
  })
  .catch((err) => {
    console.error("DB Connection Failed ", err.message);
  });
