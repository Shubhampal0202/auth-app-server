const rateLimit = require("express-rate-limit");
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  message: {
    success: false,
    message: "Too many login attempts. Please try again after 15 minutes.",
  },
});

const signupLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  message: {
    success: false,
    message: "Too many signup attempts. Please try again later.",
  },
});
const forgetPasswordLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 3,
  message: {
    success: false,
    message: "Too many password reset requests. Please try again after 1 hour.",
  },
});

const verifyOtpLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 10,
  message: {
    success: false,
    message: "Too many OTP verification attempts. Please try again later.",
  },
});

const resetPasswordLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  message: {
    success: false,
    message: "Too many password reset attempts. Please try again later.",
  },
});

module.exports = {
  loginLimiter,
  signupLimiter,
  forgetPasswordLimiter,
  verifyOtpLimiter,
  resetPasswordLimiter,
};
