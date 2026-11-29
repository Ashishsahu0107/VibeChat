import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import { isEmailJsConfigured, sendRegistrationOtpEmail } from "./src/utils/sendEmail.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, ".env") });

async function testEmailJS() {
  console.log("\n==================================================");
  console.log("🔍 Testing EmailJS Configuration for VibeChat");
  console.log("==================================================");

  const serviceId = process.env.EMAILJS_SERVICE_ID;
  const templateId = process.env.EMAILJS_TEMPLATE_ID;
  const publicKey = process.env.EMAILJS_PUBLIC_KEY;
  const privateKey = process.env.EMAILJS_PRIVATE_KEY;

  console.log("Service ID  :", serviceId || "NOT SET");
  console.log("Template ID :", templateId || "NOT SET");
  console.log("Public Key  :", publicKey ? publicKey.substring(0, 8) + "..." : "NOT SET");
  console.log("Private Key :", privateKey ? privateKey.substring(0, 8) + "..." : "NOT SET (optional for some setups)");

  const isConfigured = isEmailJsConfigured();

  if (!isConfigured) {
    console.log("\n⚠️ EmailJS credentials are not yet configured in server/.env.");
    console.log("To set up EmailJS (100% Free):");
    console.log("1. Sign up / Log in at https://dashboard.emailjs.com/");
    console.log("2. Go to 'Email Services' -> Add Service (e.g. Gmail) -> Copy Service ID (EMAILJS_SERVICE_ID)");
    console.log("3. Go to 'Email Templates' -> Create New Template -> Copy Template ID (EMAILJS_TEMPLATE_ID)");
    console.log("   In Template content, use: {{otp}} or {{passcode}} for the code, and {{to_name}} for the name.");
    console.log("   Set 'To Email' to: {{to_email}}");
    console.log("4. Go to 'Account' -> 'API Keys' -> Copy Public Key (EMAILJS_PUBLIC_KEY) & Private Key (EMAILJS_PRIVATE_KEY)");
    console.log("5. Paste them into server/.env and restart server.\n");
    return;
  }

  console.log("\n📡 Credentials detected! Testing test email dispatch...");
  const targetEmail = process.argv[2] || "test@example.com";

  try {
    const testOtp = "849201";
    console.log(`Sending test verification email to: ${targetEmail}`);
    const result = await sendRegistrationOtpEmail(targetEmail, testOtp, "Test User");
    console.log("✅ EmailJS dispatched successfully!", result);
  } catch (error) {
    console.error("❌ EmailJS Error:", error.message);
  }
}

testEmailJS();
