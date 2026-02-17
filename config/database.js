const mongoose = require('mongoose');

/**
 * Connect to MongoDB Atlas
 * Configures connection pool, timeouts, and event handlers
 */
let eventHandlersRegistered = false;

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGO_URI, {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
    });

    // Register event handlers only once (prevents duplicates on serverless cold starts)
    if (!eventHandlersRegistered) {
      mongoose.connection.on('error', (err) => {
        console.error(`MongoDB connection error: ${err}`);
      });

      mongoose.connection.on('disconnected', () => {
        console.log('MongoDB disconnected');
      });

      eventHandlersRegistered = true;
    }

    console.log(`MongoDB Connected: ${conn.connection.host}`);
  } catch (error) {
    console.error(`Error connecting to MongoDB: ${error.message}`);
    throw error;
  }
};

module.exports = connectDB;
