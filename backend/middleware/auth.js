const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { jwtOptions, sessionIsValid } = require('../utils/credentials');

const auth = async (req, res, next) => {
  try {
    // Get token from header
    const authHeader = req.header("Authorization");

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "No token provided, authorization denied",
      });
    }

    // Extract token
    const token = authHeader.substring(7); // Remove 'Bearer ' prefix

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "No token provided, authorization denied",
      });
    }

    try {
      // Verify token
      const decoded = jwt.verify(token, process.env.JWT_SECRET, jwtOptions);

      // Check if user still exists and is active
      const user = await User.findById(decoded.userId).select("-password");

      if (!user) {
        return res.status(401).json({
          success: false,
          message: "Token is not valid - user not found",
        });
      }

      if (!user.isActive) {
        return res.status(401).json({
          success: false,
          message: "Account has been deactivated",
        });
      }

      if (!sessionIsValid(decoded, user)) {
        return res.status(401).json({ success: false, message: 'Session expired. Please sign in again.', code: 'TOKEN_EXPIRED' });
      }

      // Add user info to request
      req.user = {
        id: decoded.userId,
        userId: decoded.userId, // Keep both for compatibility
        userType: user.userType,
        email: user.email,
        sessionStartedAt: decoded.sessionStartedAt,
      };

      next();
    } catch (jwtError) {
      if (jwtError.name === "TokenExpiredError") {
        return res.status(401).json({
          success: false,
          message: "Token has expired",
          code: "TOKEN_EXPIRED",
        });
      } else if (jwtError.name === "JsonWebTokenError") {
        return res.status(401).json({
          success: false,
          message: "Token is not valid",
        });
      } else {
        throw jwtError;
      }
    }
  } catch (error) {
    console.error("Auth middleware error:", error);
    res.status(500).json({
      success: false,
      message: "Server error in authentication",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};

// Middleware to check if user is a specific type
const requireUserType = (userType) => {
  return (req, res, next) => {
    if (req.user.userType !== userType) {
      return res.status(403).json({
        success: false,
        message: `Access denied. ${userType} account required.`,
      });
    }
    next();
  };
};

// Middleware to check if user is either jobseeker or employer
const requireAnyUserType = (userTypes) => {
  return (req, res, next) => {
    if (!userTypes.includes(req.user.userType)) {
      return res.status(403).json({
        success: false,
        message: `Access denied. One of the following account types required: ${userTypes.join(
          ", ",
        )}`,
      });
    }
    next();
  };
};

// Middleware to check if user is admin
const requireAdmin = (req, res, next) => {
  if (req.user.userType !== "admin") {
    return res.status(403).json({
      success: false,
      message: "Access denied. Admin privileges required.",
    });
  }
  next();
};

// Optional auth middleware - doesn't fail if no token provided
const optionalAuth = async (req, res, next) => {
  try {
    // Get token from header
    const authHeader = req.header("Authorization");

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      // No token provided, continue without user info
      return next();
    }

    // Extract token
    const token = authHeader.substring(7); // Remove 'Bearer ' prefix

    if (!token) {
      // No token provided, continue without user info
      return next();
    }

    try {
      // Verify token
      const decoded = jwt.verify(token, process.env.JWT_SECRET, jwtOptions);

      // Check if user still exists and is active
      const user = await User.findById(decoded.userId).select("-password");

      if (user && user.isActive && sessionIsValid(decoded, user)) {
        // Add user info to request if valid
        req.user = {
          id: decoded.userId,
          userId: decoded.userId, // Keep both for compatibility
          userType: user.userType,
          email: user.email,
          sessionStartedAt: decoded.sessionStartedAt,
        };
      }
    } catch (jwtError) {
      // Token invalid, continue without user info
      console.log("Optional auth - invalid token:", jwtError.message);
    }

    next();
  } catch (error) {
    console.error("Optional auth middleware error:", error);
    // Don't fail the request, just continue without user info
    next();
  }
};

module.exports = {
  auth,
  optionalAuth,
  requireUserType,
  requireAnyUserType,
  requireAdmin,
};
