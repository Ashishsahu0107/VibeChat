import express from "express";
import { submitContactForm } from "../controllers/publicController.js";
import rateLimit from "express-rate-limit";

const router = express.Router();

// Public route to submit a contact form
const contactLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many contact submissions. Please try again later." },
});

router.post("/contact", contactLimiter, submitContactForm);

export default router;
