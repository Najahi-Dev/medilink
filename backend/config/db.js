const mongoose = require("mongoose");

const connectDB = async () => {
  try {
    const mode = process.env.DB_MODE || "local";

    if (!["local", "atlas"].includes(mode)) {
      throw new Error("Invalid DB_MODE. Use local or atlas.");
    }

    const mongoURI =
      mode === "atlas"
        ? process.env.MONGO_ATLAS_URI
        : process.env.MONGO_LOCAL_URI;

    if (!mongoURI) {
      throw new Error(`MongoDB URI missing for ${mode}`);
    }

    await mongoose.connect(mongoURI);

    console.log(`MongoDB ${mode} connected successfully`);
    console.log(`Database: ${mongoose.connection.name}`);
  } catch (error) {
    console.error("MongoDB connection failed:", error.message);
    process.exit(1);
  }
};

module.exports = connectDB;
