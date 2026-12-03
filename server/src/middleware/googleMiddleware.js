import { OAuth2Client } from "google-auth-library";

export const GoogleProtect = async (req, res, next) => {
  try {
    const { idToken, email, id } = req.body;
    if (!idToken || !process.env.GOOGLE_CLIENT_ID) {
      const error = new Error("Google authentication is not configured");
      error.statusCode = 503;
      return next(error);
    }

    const client = new OAuth2Client();
    const ticket = await client.verifyIdToken({
      idToken: idToken,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    const payload = ticket.getPayload();
    if (
      payload?.email_verified !== true ||
      String(email).trim().toLowerCase() !== String(payload.email).trim().toLowerCase() ||
      id !== payload.sub
    ) {
      const error = new Error("User Not Verified");
      error.statusCode = 400;
      return next(error);
    }
    req.googleUser = payload;
    next();
  } catch (error) {
    next(error);
  }
};
