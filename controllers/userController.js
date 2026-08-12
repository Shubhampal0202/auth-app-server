const validator = require("validator");
const { User } = require("../model/userSchema");
const { sendEmail } = require("../utils/sendMails");
const bcrypt = require("bcrypt");
const { generateToken, verifyToken } = require("../utils/generateToken");
const cloudinary = require("../config/cloudinary");
const uploadImage = require("../utils/uploadImage");

async function signup(req, res) {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password) {
      return res
        .status(400)
        .json({ success: false, message: "All fields are required" });
    }
    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: "Password must be atleast 6 characters",
      });
    }

    const userExist = await User.findOne({ email });
    if (userExist) {
      return res
        .status(400)
        .json({ success: false, message: "User already exist" }); //no need to check it
    }
    const hashedPassword = await bcrypt.hash(password, 10);
    const user = new User({
      name,
      email,
      password: hashedPassword,
    });
    await user.save();
    return res
      .status(201)
      .json({ success: true, message: "User created successfuly" });
  } catch (err) {
    console.error(err);
    if (err.name === "ValidationError") {
      const messages = Object.values(err.errors).map((val) => val.message);
      return res.status(400).json({ success: false, message: messages[0] });
    }
    if (err.code === 11000) {
      // Handle duplicate key error caused by race condition
      const field = Object.keys(err.keyValue)[0];
      const value = err.keyValue[field];
      return res.status(400).json({
        success: false,
        message: `${field} "${value}" already exist`,
      });
    }
    return res
      .status(500)
      .json({ success: false, message: "Internal Server Error" });
  }
}
async function signin(req, res) {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res
        .status(400)
        .json({ success: false, message: "All fields are required" });
    }
    const userExist = await User.findOne({
      email: email.toLowerCase().trim(),
      isDeleted: false,
    });
    if (!userExist) {
      return res
        .status(400)
        .json({ success: false, message: "Wrong credentials" });
    }
    const isMatch = await bcrypt.compare(password, userExist.password);
    if (!isMatch) {
      return res
        .status(400)
        .json({ success: false, message: "Wrong credentials" });
    }
    const token = generateToken({ id: userExist._id }, { expiresIn: "1d" });

    return res
      .cookie("token", token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
        maxAge: 24 * 60 * 60 * 1000,
      })
      .status(200)
      .json({
        success: true,
        message: "LoggedIn successfully",
        user: {
          name: userExist.name,
          email: userExist.email,
          profileUrl: userExist.profileUrl,
          role: userExist.role,
          isVerified: userExist.isVerified,
          createdAt: userExist.createdAt,
        },
      });
  } catch (err) {
    console.error(err);
    return res
      .status(500)
      .json({ success: false, message: "Internal Server Error" });
  }
}
async function logout(req, res) {
  try {
    res.clearCookie("token", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    });

    return res.status(200).json({
      success: true,
      message: "You are logged out successfully",
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
    });
  }
}

async function changePassword(req, res) {
  try {
    const { oldPassword, newPassword } = req.body;
    const user = req.user;
    if (!oldPassword || !newPassword) {
      return res
        .status(400)
        .json({ success: false, message: "Please enter old and new password" });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: "Password must be atleast 6 characters",
      });
    }
    if (oldPassword === newPassword) {
      return res.status(400).json({
        success: false,
        message: "New password must be different",
      });
    }
    const isMatch = await bcrypt.compare(oldPassword, user.password);
    if (!isMatch) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid credentials" });
    }
    const hashedPassword = await bcrypt.hash(newPassword, 10);
    user.password = hashedPassword;
    await user.save();

    res.clearCookie("token", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
    });
    return res.status(200).json({
      success: true,
      message: "Password updated successfully,Please login again",
    });
  } catch (err) {
    console.error(err);
    return res
      .status(500)
      .json({ success: false, message: "Internal Server Error" });
  }
}

async function forgotPassword(req, res) {
  try {
    const { email } = req.body;
    if (!email) {
      return res
        .status(400)
        .json({ success: false, message: "Please enter your email" });
    }
    const normalizedEmail = email.toLowerCase().trim();
    const user = await User.findOne({
      email: normalizedEmail,
      isDeleted: false,
    });
    if (!user) {
      const fakeOtp = Math.floor(100000 + Math.random() * 900000).toString(); // For non-existing users to prevent timing attacks
      await bcrypt.hash(fakeOtp, 10);
      return res.status(200).json({
        success: true,
        message: "If email exists, OTP has been sent",
      });
    }
    let timeLeft = 0;
    if (user.expireOtp) {
      timeLeft = user.expireOtp - Date.now();
    }

    if (timeLeft > 4 * 60 * 1000) {
      return res.status(400).json({
        success: false,
        message: "Please wait 1 minute before requesting OTP again",
      });
    }
    const otp = Math.floor(100000 + Math.random() * 900000).toString();

    const bodyHtml = `<h2>Dear ${user.name}</h2>
    <p>The OTP to reset your password is <b>${otp}</b>. Valid for next 5 minutes</p>`;
    const subject = "OTP FOR RESETTING YOUR ACCOUNT PASSWORD🚀";

    await sendEmail(subject, normalizedEmail, bodyHtml);
    const hashedOtp = await bcrypt.hash(otp, 10);
    user.expireOtp = new Date(Date.now() + 5 * 60 * 1000);
    user.otp = hashedOtp;
    await user.save();
    const resetToken = generateToken(
      { id: user._id, step: "otp" },
      { expiresIn: "5m" },
    );
    res.cookie("resetToken", resetToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 5 * 60 * 1000,
    });
    return res
      .status(200)
      .json({ success: true, message: "OTP sent successfully" });
  } catch (err) {
    console.error("Forgot Password Error:", err.message);
    if (err.isEmailError) {
      return res.status(400).json({
        success: false,
        message: "Failed to send OTP",
      });
    }
    return res
      .status(500)
      .json({ success: false, message: "Internal Server Error" });
  }
}

async function verifyOtp(req, res) {
  try {
    const { otp } = req.body;
    if (!otp) {
      return res
        .status(401)
        .json({ success: false, message: "Please enter otp" });
    }
    const token = req.cookies.resetToken;
    if (!token) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }

    const decoded = verifyToken(token);
    const user = await User.findOne({ _id: decoded.id, isDeleted: false });
    if (!user) {
      return res
        .status(400)
        .json({ success: false, message: "User not found" });
    }

    if (!user.otp || !user.expireOtp) {
      return res.status(400).json({ success: false, message: "Invalid OTP" });
    }

    if (Date.now() > user.expireOtp) {
      return res.status(400).json({ success: false, message: "OTP expired" });
    }

    const isMatch = await bcrypt.compare(otp, user.otp);
    if (!isMatch) {
      return res.status(400).json({ success: false, message: "Invalid OTP" });
    }
    user.otp = null;
    user.expireOtp = null;
    await user.save();
    const resetToken = generateToken(
      { id: user._id, step: "reset" },
      { expiresIn: "5m" },
    );
    res.cookie("resetToken", resetToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 5 * 60 * 1000,
    });
    return res.status(200).json({ success: true, message: "OTP verified" });
  } catch (err) {
    console.error("Otp verification Error", err.message);
    if (err.name === "TokenExpiredError") {
      return res.status(401).json({
        success: false,
        message: "Token expired, please make request again for forgot password",
      });
    }

    if (err.name === "JsonWebTokenError") {
      return res.status(401).json({
        success: false,
        message: "Invalid token",
      });
    }
    return res
      .status(500)
      .json({ success: false, message: "Internal Server Error" });
  }
}

async function resetPassword(req, res) {
  try {
    const { newPassword } = req.body;
    if (!newPassword || newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: "password must be atleast 6 characters",
      });
    }
    const token = req.cookies.resetToken;
    if (!token) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }

    const decoded = verifyToken(token);
    if (decoded.step !== "reset") {
      return res.status(403).json({
        success: false,
        message: "Invalid flow",
      });
    }
    const user = await User.findOne({ _id: decoded.id, isDeleted: false });

    if (!user) {
      return res
        .status(400)
        .json({ success: false, message: "User not found" });
    }
    const isSame = await bcrypt.compare(newPassword, user.password);
    if (isSame) {
      return res.status(400).json({
        success: false,
        message: "New password cannot be same as old password",
      });
    }
    const hashedPassword = await bcrypt.hash(newPassword, 10);
    user.password = hashedPassword;
    await user.save();
    res.clearCookie("resetToken", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
    });
    return res
      .status(200)
      .json({ success: true, message: "Password reset successfully" });
  } catch (err) {
    console.error(err);
    if (err.name === "TokenExpiredError") {
      return res.status(401).json({
        success: false,
        message: "Token expired, please make request again for forgot password",
      });
    }

    if (err.name === "JsonWebTokenError") {
      return res.status(401).json({
        success: false,
        message: "Invalid token",
      });
    }

    return res
      .status(500)
      .json({ success: false, message: "Internal Server Error" });
  }
}

async function getUser(req, res) {
  try {
    const user = req.user;
    return res.status(200).json({
      success: true,
      message: "Get profile data",
      user: {
        name: user.name,
        email: user.email,
        profileUrl: user.profileUrl,
        role: user.role,
        isVerified: user.isVerified,
        createdAt: user.createdAt,
      },
    });
  } catch (err) {
    console.error(err);
    return res
      .status(500)
      .json({ success: false, message: "Internal Server Error" });
  }
}
async function sendEmailVerificationLink(req, res) {
  try {
    const user = req.user;
    if (!user) {
      return res
        .status(400)
        .json({ success: false, message: "User not found" });
    }
    if (user.isVerified) {
      return res
        .status(400)
        .json({ success: false, message: "Your email is already varified" });
    }
    const token = generateToken(
      { id: user._id, purpose: "email-verify" },
      { expiresIn: "5m" },
    );
    const url = `http://localhost:5173/email-verification/${token}`;
    const bodyHtml = `<h1>Please click this link to verify your email</h1>
     <a href=${url}>CLICK HERE</a>`;
    const subject = "EMAIL VERIFICATION LINK";
    const email = user.email;
    await sendEmail(subject, email, bodyHtml);
    return res.status(200).json({
      success: true,
      message: "Email verification link send to your email",
    });
  } catch (err) {
    console.error(err);
    if (err.isEmailError) {
      return res.status(400).json({
        success: false,
        message: err.message,
      });
    }
    return res
      .status(500)
      .json({ success: false, message: "Internal Server Error" });
  }
}
async function verifyEmail(req, res) {
  try {
    const token = req.params.token;
    if (!token) {
      return res.status(400).json({ success: false, message: "Token missing" });
    }
    const decoded = verifyToken(token);
    if (decoded.purpose !== "email-verify") {
      return res.status(403).json({ success: false, message: "Invalid flow" });
    }
    const user = await User.findOne({ _id: decoded.id, isDeleted: false });
    if (!user) {
      return res
        .status(400)
        .json({ success: false, message: "User not found" });
    }

    if (user.isVerified) {
      return res
        .status(400)
        .json({ success: false, message: "Your email is already verified" });
    }

    user.isVerified = true;
    await user.save();
    return res.status(200).json({
      success: true,
      message: "Email verified successfully",
      user: {
        name: user.name,
        email: user.email,
        isVerified: user.isVerified,
        createdAt: user.createdAt,
      },
    });
  } catch (err) {
    if (err.name === "TokenExpiredError") {
      return res.status(401).json({
        success: false,
        message: "Link expired",
      });
    }
    if (err.name === "JsonWebTokenError") {
      return res.status(401).json({
        success: false,
        message: "Invalid Link",
      });
    }
    return res
      .status(500)
      .json({ success: false, message: "Internal Server Error" });
  }
}
async function updateProfile(req, res) {
  try {
    const { name } = req.body;
    const file = req.file;
    let user = req.user;
    if (file) {
      let result;
      try {
        result = await uploadImage(file.buffer);
      } catch (err) {
        return res
          .status(500)
          .json({ success: false, message: "File upload failed" });
      }

      if (user.profileUrlId) {
        await cloudinary.uploader
          .destroy(user.profileUrlId)
          .catch((err) =>
            console.error("Error in deleting image", err.message),
          );
      }
      user.profileUrl = result.secure_url;
      user.profileUrlId = result.public_id;
    }
    if (name) {
      user.name = name;
    }
    await user.save();

    return res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      user: {
        name: user.name,
        email: user.email,
        profileUrl: user.profileUrl,
        role: user.role,
        isVerified: user.isVerified,
        createdAt: user.createdAt,
      },
    });
  } catch (err) {
    return res
      .status(500)
      .json({ success: false, message: "Internal Server Error" });
  }
}

async function getAllUsers(req, res) {
  try {
    let { currentPage, limit, search = "", role } = req.query;
    currentPage = Number(currentPage) || 1;
    limit = Math.min(Number(limit), 2) || 2;
    const allowedRoles = ["admin", "user"];
    if (currentPage < 1) {
      currentPage = 1;
    }
    const skip = (currentPage - 1) * limit;
    const filter = {
      isDeleted: false,
    };
    if (search?.trim()) {
      filter.$or = [
        { name: { $regex: search.trim(), $options: "i" } },
        { email: { $regex: search.trim(), $options: "i" } },
      ];
    }
    if (allowedRoles.includes(role)) {
      filter.role = role;
    }
    const totalUsers = await User.countDocuments(filter);
    const totalPages = Math.ceil(totalUsers / limit);
    const users = await User.find(filter)
      .select("_id name email role profileUrl isVerified createdAt")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);
    const totalAdmins = await User.countDocuments({
      isDeleted: false,
      role: "admin",
    });
    const totalVerifiedUsers = await User.countDocuments({
      isDeleted: false,
      isVerified: true,
    });
    const totalUsersInDb = await User.countDocuments({ isDeleted: false });
    return res.status(200).json({
      success: true,
      message: "Get users",
      users,
      totalUsers,
      totalPages,
      stats: {
        totalUsers: totalUsersInDb,
        totalAdmins,
        totalVerifiedUsers,
      },
    });
  } catch (err) {
    return res
      .status(500)
      .json({ success: false, message: "Internal server error" });
  }
}

async function changeUserRole(req, res) {
  try {
    const { role } = req.body;
    const { userId } = req.params;
    if (req.user._id.toString() === userId) {
      return res.status(400).json({
        success: false,
        message: "You cannot change your own role",
      });
    }
    const allowedRoles = ["admin", "user"];
    if (!allowedRoles.includes(role)) {
      return res
        .status(400)
        .json({ success: false, message: "Role can be admin or user only" });
    }

    const user = await User.findOne({ _id: userId, isDeleted: false });
    if (!user) {
      return res
        .status(404)
        .json({ success: false, message: "User not found" });
    }

    user.role = role;
    await user.save();
    return res
      .status(200)
      .json({ success: true, message: "User role changed successfully" });
  } catch (err) {
    console.error(err);
    return res
      .status(500)
      .json({ success: false, message: "Internal Server Error" });
  }
}

async function deleteUser(req, res) {
  try {
    const { userId } = req.params;
    if (req.user._id.toString() === userId) {
      return res.status(400).json({
        success: false,
        message: "You cannot delete your own account",
      });
    }
    const targetUser = await User.findOne({ _id: userId, isDeleted: false });
    if (!targetUser) {
      return res
        .status(404)
        .json({ success: false, message: "User not found" });
    }
    if (req.user.role === "admin" && targetUser.role !== "user") {
      return res.status(403).json({
        success: false,
        message: "Admins can only delete normal users",
      });
    }
    targetUser.isDeleted = true;
    targetUser.deletedAt = new Date();
    await targetUser.save();
    return res.status(200).json({
      success: true,
      message: "User deleted successfully",
    });
  } catch (err) {
    return res
      .status(500)
      .json({ success: false, message: "Internal Server Error" });
  }
}

module.exports = {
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
};
