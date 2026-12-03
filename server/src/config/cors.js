export const isAllowedOrigin = (origin) => {
  if (!origin) return true;
  if (process.env.NODE_ENV !== "production") return true;

  let hostname;
  try {
    hostname = new URL(origin).hostname.toLowerCase();
  } catch {
    return false;
  }

  const configured = (process.env.FRONTEND_URLS || process.env.FRONTEND_URL || "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);

  if (configured.includes(origin)) return true;

  return (
    hostname === "vibechat-y9gd.onrender.com" ||
    /^([a-z0-9-]+\.)?vibechat[a-z0-9-]*\.vercel\.app$/.test(hostname)
  );
};
