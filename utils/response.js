const { HTTP_STATUS } = require('../config/constants');

/**
 * Standardized API response formatters
 * All routes must use these — never use raw res.json()
 */
class ApiResponse {
  /**
   * Send a success response
   * @param {Object} res - Express response object
   * @param {Object} data - Response payload
   * @param {string} message - Human-readable message
   * @param {number} statusCode - HTTP status code (default: 200)
   */
  static success(res, data, message = 'Success', statusCode = HTTP_STATUS.OK) {
    return res.status(statusCode).json({
      status: 'success',
      message,
      data,
    });
  }

  /**
   * Send a 201 Created response
   * @param {Object} res - Express response object
   * @param {Object} data - Created resource
   * @param {string} message - Human-readable message
   */
  static created(res, data, message = 'Resource created successfully') {
    return this.success(res, data, message, HTTP_STATUS.CREATED);
  }

  /**
   * Send an error response
   * @param {Object} res - Express response object
   * @param {string} message - User-safe error message
   * @param {number} statusCode - HTTP status code (default: 500)
   * @param {Object} errors - Optional validation error details
   */
  static error(res, message, statusCode = HTTP_STATUS.INTERNAL_SERVER_ERROR, errors = null) {
    const response = {
      status: 'error',
      message,
    };

    if (errors) {
      response.errors = errors;
    }

    return res.status(statusCode).json(response);
  }
}

module.exports = ApiResponse;
