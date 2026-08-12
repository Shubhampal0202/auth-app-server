const { User } = require("../model/userSchema");
const { verifyToken } = require("../utils/generateToken");

async function verifyUser(req, res, next) {
  try {
    const token = req.cookies.token;
    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized Token missing, please login",
      });
    }
    //  Verify token
    const decoded = verifyToken(token);

    //  Find user
    const user = await User.findOne({ _id: decoded.id, isDeleted: false });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Authentication failed",
      });
    }

    // Attach user to request
    req.user = user;

    return next();
  } catch (err) {
    console.error("Auth Error:", err.message);

    // Handle JWT errors
    if (err.name === "TokenExpiredError") {
      return res.status(401).json({
        success: false,
        message: "Token expired, please login again",
      });
    }

    if (err.name === "JsonWebTokenError") {
      return res.status(401).json({
        success: false,
        message: "Invalid token",
      });
    }

    // Fallback error
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
    });
  }
}

module.exports = { verifyUser };
