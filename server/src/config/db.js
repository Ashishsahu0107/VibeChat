import mongoose from "mongoose";
import dns from "dns";

// Ensure Node.js resolves MongoDB Atlas SRV records reliably across all ISPs and Windows DNS
try {
  dns.setServers(["8.8.8.8", "1.1.1.1", "8.8.4.4"]);
} catch (e) {
  console.warn("Could not set custom DNS servers:", e.message);
}

const connectDB = async (retryCount = 0) => {
  try {
    const conn = await mongoose.connect(process.env.MONGODB_URI, {
      maxPoolSize: 50, // Maintain up to 50 socket connections for high concurrency
      minPoolSize: 10, // Maintain at least 10 socket connections ready
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
    });
    console.log(`MongoDB Connected: ${conn.connection.host}`);
  } catch (error) {
    console.error(`Error connecting to MongoDB: ${error.message}`);
    if (retryCount < 5) {
      const waitTime = Math.min(1000 * Math.pow(2, retryCount), 10000);
      console.log(
        `Retrying MongoDB connection in ${waitTime}ms (attempt ${retryCount + 1}/5)...`
      );
      setTimeout(() => connectDB(retryCount + 1), waitTime);
    } else {
      console.error("Max MongoDB connection retries reached.");
    }
  }
};

export default connectDB;
