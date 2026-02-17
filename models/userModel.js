const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const validator = require('validator');
const { ValidationError, ConflictError, AuthenticationError } = require('../utils/errors');
const { BCRYPT_SALT_ROUNDS } = require('../config/constants');

const Schema = mongoose.Schema;

const userSchema = new Schema({
  email: {
    type: String,
    required: true,
    unique: true,
  },
  password: {
    type: String,
    required: true,
  },
  firstName: {
    type: String,
    trim: true,
    maxlength: 50,
    default: null,
  },
  lastName: {
    type: String,
    trim: true,
    maxlength: 50,
    default: null,
  },
  bio: {
    type: String,
    trim: true,
    maxlength: 500,
    default: null,
  },
  avatar: {
    type: String,
    default: null,
  },
  authProvider: {
    type: String,
    enum: ['local', 'google'],
    default: 'local',
  },
  googleId: {
    type: String,
    sparse: true,
    default: null,
  },
}, { timestamps: true });

/**
 * Auto-strip password, __v, and normalize _id → id in JSON responses
 */
userSchema.set('toJSON', {
  transform: (doc, ret) => {
    ret.id = ret._id;
    delete ret._id;
    delete ret.__v;
    delete ret.password;
    return ret;
  },
});

/**
 * Static signup method
 * @param {string} email - User email address
 * @param {string} password - Raw password (will be hashed)
 * @param {Object} profileData - Optional: { firstName, lastName }
 * @returns {Promise<Object>} Created user document
 * @throws {ValidationError} If fields are missing or invalid
 * @throws {ConflictError} If email already exists
 */
userSchema.statics.signup = async function (email, password, profileData = {}) {
  if (!email || !password) {
    throw new ValidationError('All fields must be filled');
  }
  if (!validator.isEmail(email)) {
    throw new ValidationError('Email not valid');
  }
  if (!validator.isStrongPassword(password)) {
    throw new ValidationError('Password not strong enough');
  }

  const exists = await this.findOne({ email });
  if (exists) {
    throw new ConflictError('Email already in use');
  }

  const salt = await bcrypt.genSalt(BCRYPT_SALT_ROUNDS);
  const hash = await bcrypt.hash(password, salt);

  const userData = {
    email,
    password: hash,
  };

  // Add optional profile fields if provided
  if (profileData.firstName) userData.firstName = profileData.firstName;
  if (profileData.lastName) userData.lastName = profileData.lastName;

  const user = await this.create(userData);

  return user;
};

/**
 * Static login method
 * @param {string} email - User email address
 * @param {string} password - Raw password to compare
 * @returns {Promise<Object>} Authenticated user document
 * @throws {ValidationError} If fields are missing
 * @throws {AuthenticationError} If credentials are incorrect
 */
userSchema.statics.login = async function (email, password) {
  if (!email || !password) {
    throw new ValidationError('All fields must be filled');
  }

  const user = await this.findOne({ email });
  if (!user) {
    throw new AuthenticationError('Incorrect email or password');
  }

  const match = await bcrypt.compare(password, user.password);
  if (!match) {
    throw new AuthenticationError('Incorrect email or password');
  }

  return user;
};

module.exports = mongoose.model('User', userSchema);