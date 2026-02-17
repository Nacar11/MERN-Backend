const mongoose = require('mongoose');

let gridfsBucket;

/**
 * Initialize GridFS using GridFSBucket (modern API)
 * Call this after MongoDB connection is established
 * @throws {Error} If MongoDB connection is not ready
 */
const initGridFS = () => {
  const conn = mongoose.connection;

  if (!conn.db) {
    throw new Error('MongoDB connection not ready. Cannot initialize GridFS.');
  }

  // Initialize GridFSBucket (modern API — replaces deprecated gridfs-stream)
  gridfsBucket = new mongoose.mongo.GridFSBucket(conn.db, {
    bucketName: 'uploads',
  });

  console.log('✅ GridFS initialized successfully');

  return { gridfsBucket };
};

/**
 * Get the GridFS bucket instance
 * @returns {{ gridfsBucket: mongoose.mongo.GridFSBucket }}
 * @throws {Error} If GridFS has not been initialized
 */
const getGridFS = () => {
  if (!gridfsBucket) {
    throw new Error('GridFS not initialized. Call initGridFS() first.');
  }
  return { gridfsBucket };
};

module.exports = {
  initGridFS,
  getGridFS,
};
