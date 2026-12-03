import Contact from "../model/publicModel.js";

export const submitContactForm = async (req, res) => {
  try {
    const { name, email, message } = req.body;

    if (!name || !email || !message) {
      return res
        .status(400)
        .json({
          error: "Please provide all required fields (name, email, message)",
        });
    }
    if (
      typeof name !== "string" ||
      typeof email !== "string" ||
      typeof message !== "string" ||
      name.trim().length < 2 ||
      name.length > 100 ||
      message.trim().length < 5 ||
      message.length > 5000 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
    ) {
      return res.status(400).json({ error: "Invalid contact form fields" });
    }

    const newContact = new Contact({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      message: message.trim(),
    });

    await newContact.save();

    res
      .status(201)
      .json({ message: "Contact message submitted successfully!" });
  } catch (error) {
    console.error("Error in submitContactForm:", error.message);
    res.status(500).json({ error: "Internal server error" });
  }
};
