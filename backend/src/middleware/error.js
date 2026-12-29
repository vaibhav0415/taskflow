export const notFound = (req, res) => res.status(404).json({ message: "Route not found" });

// eslint-disable-next-line no-unused-vars
export function errorHandler(error, req, res, next) {
  if (error.name === "ZodError") {
    const message = error.errors.map((e) => `${e.path.join(".")}: ${e.message}`).join(", ");
    return res.status(400).json({ message });
  }
  if (error.name === "CastError") return res.status(400).json({ message: "Invalid id" });
  if (error.code === 11000) return res.status(409).json({ message: "Already exists" });

  const status = error.status || 500;
  if (status >= 500) console.error(error);
  res.status(status).json({ message: status >= 500 ? "Something went wrong" : error.message });
}
