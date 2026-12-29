import mongoose from "mongoose";
import { config } from "./env.js";

let connection;

// Cached so that warm serverless invocations reuse one connection.
export function connectDB() {
  connection ??= mongoose.connect(config.mongoUri).catch((error) => {
    connection = undefined;
    throw error;
  });
  return connection;
}
