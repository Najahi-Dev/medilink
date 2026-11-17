const mongoose = require("mongoose");

const connectDB = async () => {
  if (!process.env.JWT_ACCESS_SECRET || process.env.JWT_ACCESS_SECRET.length < 32) {
    throw new Error("JWT_ACCESS_SECRET must be set to at least 32 characters");
  }
  if (!process.env.JWT_REFRESH_SECRET || process.env.JWT_REFRESH_SECRET.length < 32) {
    throw new Error("JWT_REFRESH_SECRET must be set to at least 32 characters");
  }
  if (process.env.JWT_REFRESH_SECRET === process.env.JWT_ACCESS_SECRET) {
    throw new Error("JWT_REFRESH_SECRET must differ from JWT_ACCESS_SECRET");
  }
  const mode = process.env.DB_MODE || "local";

  if (!["local", "atlas"].includes(mode)) {
    throw new Error("Invalid DB_MODE. Use local or atlas.");
  }

  const mongoURI =
    mode === "atlas" ? process.env.MONGO_ATLAS_URI : process.env.MONGO_LOCAL_URI;

  if (!mongoURI) {
    throw new Error(`MongoDB URI missing for ${mode}`);
  }

  await mongoose.connect(mongoURI, { serverSelectionTimeoutMS: 10_000 });

  console.log(`MongoDB ${mode} connected successfully`);
  console.log(`Database: ${mongoose.connection.name}`);
};

module.exports = connectDB;
