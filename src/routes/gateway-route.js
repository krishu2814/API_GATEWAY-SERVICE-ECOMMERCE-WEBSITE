const express = require("express");
const GatewayController = require("../controller/gateway-controller");
const {
  AUTH_SERVICE_URL,
  PRODUCT_SERVICE_URL,
  CART_SERVICE_URL,
  PAYMENT_SERVICE_URL,
  ORDER_SERVICE_URL,
  INVENTORY_SERVICE_URL,
  NOTIFICATION_SERVICE_URL,
  REVIEW_SERVICE_URL,
  AI_SERVICE_URL,
  REFUND_SERVICE_URL,
} = require("../config/serverConfig");
const Authentication = require("../middleware/url-middleware");
const {
  authRateLimiter,
  orderRateLimiter,
  generalRateLimiter,
} = require("../middleware/rate-limiter");

const router = express.Router();
const gatewayController = new GatewayController();

/**
 * 1. Auth routes - Strict 15 req/min rate limit against brute-force
 */
router.use("/auth", authRateLimiter, (req, res) =>
  gatewayController.routeRequest(req, res, AUTH_SERVICE_URL),
);

/**
 * 2. Product routes:
 * - Rate limited by generalRateLimiter (100 req/min)
 * - GET requests are public for browsing & searching
 * - POST / PATCH / DELETE require Authentication
 */
router.use(
  "/products",
  generalRateLimiter,
  (req, res, next) => {
    if (req.method === "GET") {
      return next();
    }
    return Authentication(req, res, next);
  },
  (req, res) => gatewayController.routeRequest(req, res, PRODUCT_SERVICE_URL),
);

/**
 * 3. Protected routes - Authentication and Tiered Rate Limiting required
 */

// Cart routes (100 req/min)
router.use("/cart", generalRateLimiter, Authentication, (req, res) =>
  gatewayController.routeRequest(req, res, CART_SERVICE_URL),
);

// Order routes (30 req/min)
router.use("/orders", orderRateLimiter, Authentication, (req, res) =>
  gatewayController.routeRequest(req, res, ORDER_SERVICE_URL),
);

// Payment routes (30 req/min, public for webhooks & config discovery)
router.use(
  "/payment",
  orderRateLimiter,
  (req, res, next) => {
    if (req.path.startsWith("/webhook") || req.path === "/config") {
      return next();
    }
    return Authentication(req, res, next);
  },
  (req, res) => gatewayController.routeRequest(req, res, PAYMENT_SERVICE_URL),
);

// Inventory routes (100 req/min, GET is public for stock availability)
router.use(
  "/inventory",
  generalRateLimiter,
  (req, res, next) => {
    if (req.method === "GET") {
      return next();
    }
    return Authentication(req, res, next);
  },
  (req, res) => gatewayController.routeRequest(req, res, INVENTORY_SERVICE_URL, "/inventory"),
);

// Reservation routes (100 req/min)
router.use("/reservations", generalRateLimiter, Authentication, (req, res) =>
  gatewayController.routeRequest(req, res, INVENTORY_SERVICE_URL, "/reservations"),
);

// Notification routes (100 req/min)
router.use("/notifications", generalRateLimiter, Authentication, (req, res) =>
  gatewayController.routeRequest(req, res, NOTIFICATION_SERVICE_URL),
);

// Coupon routes (100 req/min)
router.use("/coupons", generalRateLimiter, Authentication, (req, res) =>
  gatewayController.routeRequest(req, res, ORDER_SERVICE_URL, "/coupons"),
);

// Review & Rating routes (100 req/min)
router.use(
  "/reviews",
  generalRateLimiter,
  (req, res, next) => {
    // Allow public read access to product reviews and rating summaries
    if (req.method === "GET" && req.path.startsWith("/product/")) {
      return next();
    }
    return Authentication(req, res, next);
  },
  (req, res) => gatewayController.routeRequest(req, res, REVIEW_SERVICE_URL),
);

// AI Service routes (100 req/min)
router.use(
  "/ai",
  generalRateLimiter,
  (req, res, next) => {
    // Public & Guest access for AI Chat assistant, policy search, and diagnostic endpoints
    if (
      req.path.startsWith("/agent/chat") ||
      req.path.startsWith("/v1/agent/chat") ||
      (req.method === "GET" &&
        (req.path === "/support/policy/search" || req.path === "/v1/support/policy/search")) ||
      req.path === "/health" ||
      req.path === "/ping"
    ) {
      return next();
    }
    return Authentication(req, res, next);
  },
  (req, res) => gatewayController.routeRequest(req, res, AI_SERVICE_URL),
);

// Return & Refund RMA routes (100 req/min)
router.use("/returns", generalRateLimiter, Authentication, (req, res) =>
  gatewayController.routeRequest(req, res, REFUND_SERVICE_URL),
);

router.use("/refunds", generalRateLimiter, Authentication, (req, res) =>
  gatewayController.routeRequest(req, res, REFUND_SERVICE_URL),
);

module.exports = router;
