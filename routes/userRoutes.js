const express = require("express");
const router = express.Router();
const {
  signup,
  signin,
  logout,
  changePassword,
  forgotPassword,
  verifyOtp,
  resetPassword,
  getUser,
  sendEmailVerificationLink,
  verifyEmail,
  updateProfile,
  getAllUsers,
  changeUserRole,
  deleteUser,
} = require("../controllers/userController");
const { verifyUser } = require("../middleware/auth");
const uploadSingle = require("../middleware/multer");
const authorizeAdmin = require("../middleware/authorizeAdmin");
const {
  loginLimiter,
  signupLimiter,
  forgetPasswordLimiter,
  verifyOtpLimiter,
  resetPasswordLimiter,
} = require("../middleware/rateLimiter");

router.post("/signup", signupLimiter, signup);
router.post("/signin", loginLimiter, signin);
router.post("/logout", logout);
router.post("/change-password", verifyUser, changePassword);
router.post("/forgot-password", forgetPasswordLimiter, forgotPassword);
router.post("/verify-otp", verifyOtpLimiter, verifyOtp);
router.post("/reset-password", resetPasswordLimiter, resetPassword);
router.get("/me", verifyUser, getUser);
router.post(
  "/send-email-verification-link",
  verifyUser,
  sendEmailVerificationLink,
);
router.get("/email-verify/:token", verifyEmail);
router.post("/update-profile", verifyUser, uploadSingle("file"), updateProfile);

// admin routes
router.get(
  "/admin/users",
  verifyUser,
  authorizeAdmin("admin", "super-admin"),
  getAllUsers,
);
router.patch(
  "/admin/change-user-role/:userId",
  verifyUser,
  authorizeAdmin("super-admin"),
  changeUserRole,
);
router.patch(
  "/admin/delete-user/:userId",
  verifyUser,
  authorizeAdmin("admin", "super-admin"),
  deleteUser,
);

module.exports = router;
