import { createApp } from "./src/app.js";
import { config } from "./src/config/env.js";
import { connectDB } from "./src/config/db.js";

const app = createApp();

// On Vercel the platform calls the exported app; elsewhere we listen ourselves.
if (!process.env.VERCEL) {
  await connectDB();
  app.listen(config.port, () => console.log(`TaskFlow API on :${config.port}`));
}

export default app;
