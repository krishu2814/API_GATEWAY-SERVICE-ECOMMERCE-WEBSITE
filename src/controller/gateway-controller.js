const UrlService = require("../service/url-service");

class GatewayController {
  constructor() {
    this.urlService = new UrlService();
  }

  async routeRequest(req, res, serviceUrl, prefix = "") {
    try {
      const response = await this.urlService.forwardRequest(
        req,
        serviceUrl,
        prefix,
      );

      if (response.headers) {
        if (response.headers["x-cache"]) {
          res.setHeader("X-Cache", response.headers["x-cache"]);
        }
        if (response.headers["x-correlation-id"]) {
          res.setHeader("X-Correlation-ID", response.headers["x-correlation-id"]);
        }
      }

      if (req.correlationId) {
        res.setHeader("X-Correlation-ID", req.correlationId);
      }

      const contentType = response.headers?.["content-type"] || "";
      if (
        contentType.includes("text/event-stream") ||
        typeof response.data?.pipe === "function"
      ) {
        res.status(response.status || 200);
        res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
        res.setHeader("Cache-Control", "no-cache, no-transform");
        res.setHeader("Connection", "keep-alive");
        res.setHeader("X-Accel-Buffering", "no");
        if (typeof res.flushHeaders === "function") {
          res.flushHeaders();
        }

        response.data.pipe(res);
        req.on("close", () => {
          try {
            response.data.destroy();
          } catch {
            // Ignore cleanup errors on already-closed stream
          }
        });
        return;
      }

      return res.status(response.status).json(response.data);
    } catch (error) {
      if (req.correlationId) {
        res.setHeader("X-Correlation-ID", req.correlationId);
      }
      if (error.response?.headers?.["x-cache"]) {
        res.setHeader("X-Cache", error.response.headers["x-cache"]);
      }
      const status =
        error.response?.status ||
        (error.code === "ECONNABORTED" ? 504 : error.code === "ECONNREFUSED" ? 503 : 502);

      const errorData =
        error.response?.data && typeof error.response.data.pipe !== "function"
          ? error.response.data
          : null;
      const message = errorData?.message || error.message || "API Gateway routing failure";

      return res.status(status).json(
        errorData || {
          success: false,
          message,
          errorCode: error.code || "GATEWAY_ROUTING_ERROR",
          error: message,
          err: message,
          data: {},
        },
      );
    }
  }
}

module.exports = GatewayController;
