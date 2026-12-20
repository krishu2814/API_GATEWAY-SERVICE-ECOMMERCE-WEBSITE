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
      // console.log('Forwarding request to:', targetUrl);
      const headers = {
        "Content-Type": "application/json",
        Authorization: req.headers.authorization || "",
        "x-user-id": req.user?.id || req.user?._id || "",
        "x-user-role": req.user?.role || "",
        "x-user-email": req.user?.email || "",
        "x-correlation-id": req.correlationId || "",
      };
      if (process.env.INTERNAL_SERVICE_SECRET) {
        headers["x-internal-service-key"] = process.env.INTERNAL_SERVICE_SECRET;
      }

      const response = await axios({
        method: req.method,
        url: targetUrl,
        params: req.query,
        data: req.body,
        headers,
      });
      // console.log('Received response from service:', response.status);
      return response;
    } catch (error) {
      // console.error('Error forwarding request:', error.message);
      if (error.response) {
        // console.log(error.response.status);
        // console.log(error.response.data);
      }
      throw error;
    }
  }
}

module.exports = UrlService;
