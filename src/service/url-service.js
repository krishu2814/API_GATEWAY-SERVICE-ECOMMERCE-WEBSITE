const axios = require("axios");

class UrlService {
  async forwardRequest(req, serviceUrl, prefix = "") {
    try {
      const cleanUrl = req.url.startsWith("/v1/")
        ? req.url.replace(/^\/v1/, "")
        : req.url === "/v1"
          ? "/"
          : req.url;
      const targetUrl = `${serviceUrl}/api/v1${prefix}${cleanUrl}`;
      const isWebhook = cleanUrl.startsWith("/webhook");
      const isAIRequest = (req.baseUrl || "").includes("/ai") || (req.originalUrl || "").includes("/ai/");
      const isStream =
        cleanUrl === "/stream" ||
        cleanUrl.startsWith("/stream?") ||
        (req.headers.accept || "").includes("text/event-stream");

      const headers = {
        "Content-Type": req.headers["content-type"] || "application/json",
        Authorization: req.headers.authorization || "",
        "x-user-id": req.user?.id || req.user?._id || "",
        "x-user-role": req.user?.role || "",
        "x-user-email": req.user?.email || "",
        "x-correlation-id": req.correlationId || "",
      };
      if (isStream) {
        headers.Accept = "text/event-stream";
      }
      if (process.env.INTERNAL_SERVICE_SECRET) {
        headers["x-internal-service-key"] = process.env.INTERNAL_SERVICE_SECRET;
      }
      if (req.headers["stripe-signature"]) {
        headers["stripe-signature"] = req.headers["stripe-signature"];
      }
      if (req.headers["x-razorpay-signature"]) {
        headers["x-razorpay-signature"] = req.headers["x-razorpay-signature"];
      }
      if (req.headers["idempotency-key"]) {
        headers["idempotency-key"] = req.headers["idempotency-key"];
      }

      const payload = isWebhook && req.rawBody ? req.rawBody : req.body;

      const response = await axios({
        method: req.method,
        url: targetUrl,
        params: req.query,
        ...(isStream && req.method === "GET" ? {} : { data: payload }),
        headers,
        responseType: isStream ? "stream" : "json",
        timeout: isStream ? 0 : isAIRequest ? 35000 : 15000,
      });
      return response;
    } catch (error) {
      throw error;
    }
  }
}

module.exports = UrlService;
