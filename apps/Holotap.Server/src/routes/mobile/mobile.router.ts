/**
 * =============================================================================
 * HoloTap Engineering - Mobile Registration Router
 * =============================================================================
 * File: apps/Holotap.Server/src/routes/mobile/mobile.router.ts
 * Engineers:
 *   - Raymond Newton (E5357171)
 *   - Copilot Engineering Assistant
 * Layer: Server / API / Mobile
 * Revision: v5.1.0 HERO
 * Date: 27 November 2026
 * Copyright (c) 2026 HoloTap Technologies Ltd.
 * =============================================================================
 *
 * Module Purpose
 * Provides the server-owned mobile registration API boundary.
 *
 * Module Responsibilities
 * - Validate registration requests.
 * - Expose registration diagnostics.
 * - Generate registration metadata.
 * - Return deterministic responses.
 * - Surface error details during HERO testing.
 * =============================================================================
 */

import crypto from "crypto";
import {
  Router,
  Request,
  Response,
} from "express";

const router = Router();

console.log(
  "[MOBILE_ROUTER] Loaded",
);

interface MobileRegistrationRequest {
  mobile_number: string;
  country_code: string;
  device_id: string;
  platform: string;
  push_token?: string;
}

/*
 * -----------------------------------------------------------------------------
 * Health Endpoint
 * GET /api/mobile/register
 * -----------------------------------------------------------------------------
 */
router.get(
  "/register",
  (_req: Request, res: Response) => {
    return res.status(200).json({
      route: "mobile/register",
      status: "online",
      timestamp: new Date().toISOString(),
    });
  },
);

/*
 * -----------------------------------------------------------------------------
 * Registration Endpoint
 * POST /api/mobile/register
 * -----------------------------------------------------------------------------
 */
router.post(
  "/register",
  async (req: Request, res: Response) => {
    const correlationId =
      req.correlationId ??
      crypto.randomUUID();

    try {
      console.log(
        "[MOBILE_REGISTER] Request received",
        {
          correlationId,
          body: req.body,
        },
      );

      const {
        mobile_number,
        country_code,
        device_id,
        platform,
        push_token,
      } =
        req.body as Partial<MobileRegistrationRequest>;

      if (
        !mobile_number ||
        !country_code ||
        !device_id ||
        !platform
      ) {
        console.error(
          "[MOBILE_REGISTER] Validation failed",
          {
            correlationId,
            mobile_number,
            country_code,
            device_id,
            platform,
          },
        );

        return res.status(400).json({
          success: false,
          message:
            "Invalid mobile registration payload",
          correlationId,
        });
      }

      const sessionId =
        crypto.randomUUID();

      const actorId =
        crypto.randomUUID();

      console.log(
        "[MOBILE_REGISTER] Registration accepted",
        {
          correlationId,
          actorId,
          sessionId,
          mobile_number,
          device_id,
          platform,
        },
      );

      return res.status(200).json({
        success: true,
        message:
          "Mobile registration accepted",
        correlationId,
        actorId,
        sessionId,
        registration: {
          mobile_number,
          country_code,
          device_id,
          platform,
          push_token:
            push_token ?? null,
        },
      });
    } catch (error) {
      console.error(
        "[MOBILE_REGISTER] Unhandled error",
        {
          correlationId,
          error,
        },
      );

      return res.status(500).json({
        success: false,
        message:
          "Internal registration error",
        correlationId,
      });
    }
  },
);

export default router;