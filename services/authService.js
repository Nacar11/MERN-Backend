const jwt = require('jsonwebtoken');
const User = require('../models/userModel');
const { AuthenticationError, ValidationError, NotFoundError } = require('../utils/errors');
const { TOKEN_EXPIRY } = require('../config/constants');

/**
 * Authentication Service
 * Handles all authentication-related business logic
 */
class AuthService {
  /**
   * Generate JWT token for a user
   * @param {string} userId - The user's MongoDB ObjectId
   * @param {string} expiresIn - Token expiry duration (default: 7 days)
   * @returns {string} Signed JWT token
   */
  static generateToken(userId, expiresIn = TOKEN_EXPIRY.ACCESS_TOKEN) {
    return jwt.sign({ _id: userId }, process.env.SECRET, { expiresIn });
  }

  /**
   * Verify and decode a JWT token
   * @param {string} token - JWT token to verify
   * @returns {Object} Decoded token payload
   * @throws {AuthenticationError} If token is invalid or expired
   */
  static verifyToken(token) {
    try {
      return jwt.verify(token, process.env.SECRET);
    } catch (error) {
      if (error.name === 'TokenExpiredError') {
        throw new AuthenticationError('Token has expired');
      }
      if (error.name === 'JsonWebTokenError') {
        throw new AuthenticationError('Invalid token');
      }
      throw new AuthenticationError('Token verification failed');
    }
  }

  /**
   * Register a new user
   * @param {string} email - User email address
   * @param {string} password - Raw password (will be hashed by User model)
   * @param {Object} profileData - Optional profile fields: { firstName, lastName }
   * @returns {Promise<Object>} Object containing user data and JWT token
   * @throws {ValidationError} If email or password are missing/invalid
   * @throws {ConflictError} If email already exists (thrown by User.signup)
   */
  static async signup(email, password, profileData = {}) {
    const user = await User.signup(email, password, profileData);
    const token = AuthService.generateToken(user._id);

    return {
      user: user.toJSON(),
      token,
    };
  }

  /**
   * Authenticate a user with email and password
   * @param {string} email - User email address
   * @param {string} password - Raw password to compare
   * @returns {Promise<Object>} Object containing user data and JWT token
   * @throws {ValidationError} If email or password are missing
   * @throws {AuthenticationError} If credentials are incorrect (thrown by User.login)
   */
  static async login(email, password) {
    const user = await User.login(email, password);
    const token = AuthService.generateToken(user._id);

    return {
      user: user.toJSON(),
      token,
    };
  }

  /**
   * Get a user by their MongoDB ID
   * @param {string} userId - MongoDB ObjectId string
   * @returns {Promise<Object>} User document (password excluded via toJSON transform)
   * @throws {NotFoundError} If user does not exist
   */
  static async getUserById(userId) {
    const user = await User.findById(userId);
    if (!user) {
      throw new NotFoundError('User');
    }
    return user;
  }
}

module.exports = AuthService;
