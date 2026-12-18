/*
 * =====================================================================================
 *  HoloTap Engineering — Customer HERO Payment Flow
 * -------------------------------------------------------------------------------------
 *  File: apps/Holotap.Mobile/app/(qr)/scan.tsx
 *  Engineers:
 *      Raymond Newton (E5357171)
 *      Copilot Engineering Assistant named "Watson"
 *  Layer: Mobile / Customer / QR Scanner
 *  Revision: v5.0.0
 *  Date: 17 Dec 2026
 *  Copyright (c) 2026 HoloTap
 * -------------------------------------------------------------------------------------
 *  Module Purpose:
 *      Scan a merchant HoloTap QR code and begin the customer HERO
 *      payment journey using the authoritative payment identifier.
 *
 *  Module Responsibilities:
 *      - Request and handle camera permission
 *      - Restrict barcode scanning to QR codes
 *      - Prevent duplicate scan processing
 *      - Parse and validate merchant QR payloads
 *      - Extract the authoritative payment identifier
 *      - Reject malformed or unsupported QR payloads
 *      - Navigate to the corresponding payment detail screen
 *      - Provide visible processing and scan-error states
 *      - Support retry after failed scanning
 *      - Support backward navigation
 *
 *  HERO Payment Flow:
 *      Merchant creates bill
 *          -> Merchant generates payment QR
 *          -> Customer scans QR
 *          -> Payment identifier extracted
 *          -> Payment detail screen
 *          -> Customer reviews bill
 *          -> Customer authorises payment
 *          -> Payment result
 *
 *  Security Responsibilities:
 *      - Never execute QR payload content
 *      - Never trust QR payment identifiers as authorisation
 *      - Reject malformed JSON payloads
 *      - Prevent duplicate navigation attempts
 *      - Delegate payment verification to the server
 *
 *  Pending Integration:
 *      - Registration forwarding when customer identity is required
 *      - Confirm QR payload contract against merchant generator
 *      - Confirm payment ID contract against payment.service.ts
 *      - Live-test QR scanning through payment-result
 * =====================================================================================
 */

import React, {
  useCallback,
  useRef,
  useState,
} from "react";

import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import {
  CameraView,
  useCameraPermissions,
} from "expo-camera";

import { useRouter } from "expo-router";

/*
 * =====================================================================================
 *  HERO QR PAYLOAD TYPES
 * =====================================================================================
 */

type HeroQrPayload = Record<string, unknown>;

type BarcodeScanEvent = {
  data: string;
};

/*
 * =====================================================================================
 *  QR PAYLOAD VALIDATION
 * =====================================================================================
 */

/**
 * Extracts a payment identifier from a merchant QR payload.
 *
 * The current HERO contract expects an `id` property.
 *
 * String identifiers are intentionally treated as opaque values.
 * UUID-specific validation must not be introduced until the
 * authoritative backend payment ID contract is confirmed.
 *
 * @throws Error when the QR payload is malformed or unsupported.
 */

function extractPaymentId(data: string): string {
  let parsed: unknown;

  try {
    parsed = JSON.parse(data);
  } catch {
    throw new Error(
      "This QR code does not contain valid HoloTap payment data."
    );
  }

  if (
    !parsed ||
    typeof parsed !== "object" ||
    Array.isArray(parsed)
  ) {
    throw new Error(
      "Invalid HoloTap QR payment payload."
    );
  }

  const payload = parsed as HeroQrPayload;

  /*
   * The HERO payment route requires an authoritative payment ID.
   *
   * Do not restore the retired Flow 6 identity-validation
   * contract inside the QR scanner.
   */

  const rawId = payload.id;

  if (
    typeof rawId !== "string" &&
    typeof rawId !== "number"
  ) {
    throw new Error(
      "HoloTap QR code does not contain a valid payment ID."
    );
  }

  /*
   * Reject invalid numeric identifiers.
   */

  if (
    typeof rawId === "number" &&
    (!Number.isFinite(rawId) ||
      !Number.isSafeInteger(rawId) ||
      rawId <= 0)
  ) {
    throw new Error(
      "HoloTap payment identifier is invalid."
    );
  }

  const paymentId = String(rawId).trim();

  if (paymentId.length === 0) {
    throw new Error(
      "HoloTap payment identifier cannot be empty."
    );
  }

  return paymentId;
}

/*
 * =====================================================================================
 *  HERO QR SCANNER SCREEN
 * =====================================================================================
 */

export default function QRScanScreen() {
  const router = useRouter();

  /*
   * ---------------------------------------------------------------------------
   * CAMERA PERMISSIONS
   * ---------------------------------------------------------------------------
   */

  const [
    permission,
    requestPermission,
  ] = useCameraPermissions();

  /*
   * ---------------------------------------------------------------------------
   * SCANNER STATE
   * ---------------------------------------------------------------------------
   */

  const [processing, setProcessing] = useState(false);

  const [error, setError] = useState<string | null>(null);

  /*
   * Synchronous guard against duplicate scan events.
   *
   * React state updates are asynchronous, so a ref provides
   * immediate protection against repeated camera callbacks.
   */

  const scanningRef = useRef(false);

  /*
   * ---------------------------------------------------------------------------
   * BACK NAVIGATION
   * ---------------------------------------------------------------------------
   */

  const handleBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
      return;
    }

    /*
     * Fallback to application home.
     *
     * Confirm that "/" resolves to the intended customer
     * home screen within the application route hierarchy.
     */

    router.replace("/");
  }, [router]);

  /*
   * ---------------------------------------------------------------------------
   * RETRY SCANNING
   * ---------------------------------------------------------------------------
   */

  const handleRetry = useCallback(() => {
    scanningRef.current = false;

    setProcessing(false);

    setError(null);
  }, []);

  /*
   * ---------------------------------------------------------------------------
   * HERO QR SCAN HANDLER
   * ---------------------------------------------------------------------------
   */

  const handleScan = useCallback(
    ({ data }: BarcodeScanEvent) => {
      /*
       * Prevent duplicate processing immediately.
       */

      if (scanningRef.current) {
        return;
      }

      scanningRef.current = true;

      setProcessing(true);

      setError(null);

      try {
        /*
         * Validate and extract the merchant payment ID.
         */

        const paymentId = extractPaymentId(data);

        /*
         * Navigate to the existing HERO payment detail screen.
         *
         * The payment detail screen must retrieve and verify
         * the payment using the authoritative backend.
         *
         * QR possession alone does not authorise payment.
         */

        router.replace({
          pathname: "/payments/[id]",
          params: {
            id: paymentId,
          },
        });

        /*
         * Keep scanning locked after successful navigation.
         *
         * The destination replaces the scanner screen.
         */
      } catch (scanError) {
        console.warn(
          "HoloTap HERO QR scan failed:",
          scanError
        );

        const message =
          scanError instanceof Error
            ? scanError.message
            : "Unable to read this HoloTap QR code.";

        setError(message);

        setProcessing(false);

        /*
         * Keep the scan guard active after failure.
         *
         * The customer must select Retry before the
         * camera begins accepting additional QR events.
         */
      }
    },
    [router]
  );

  /*
   * ---------------------------------------------------------------------------
   * CAMERA PERMISSION LOADING
   * ---------------------------------------------------------------------------
   */

  if (!permission) {
    return (
      <View style={styles.center}>
        <Pressable
          style={styles.permissionBackButton}
          onPress={handleBack}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Text style={styles.backButtonText}>
            Back
          </Text>
        </Pressable>

        <ActivityIndicator
          size="large"
          color="#ffffff"
        />

        <Text style={styles.message}>
          Checking camera permissions...
        </Text>
      </View>
    );
  }

  /*
   * ---------------------------------------------------------------------------
   * CAMERA PERMISSION REQUIRED
   * ---------------------------------------------------------------------------
   */

  if (!permission.granted) {
    return (
      <View style={styles.center}>
        <Pressable
          style={styles.permissionBackButton}
          onPress={handleBack}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Text style={styles.backButtonText}>
            Back
          </Text>
        </Pressable>

        <Text style={styles.title}>
          Camera access required
        </Text>

        <Text style={styles.message}>
          HoloTap needs camera access to scan a
          merchant payment QR code.
        </Text>

        <Pressable
          style={styles.button}
          onPress={() => {
            void requestPermission();
          }}
          accessibilityRole="button"
        >
          <Text style={styles.buttonText}>
            Allow camera
          </Text>
        </Pressable>
      </View>
    );
  }

  /*
   * ---------------------------------------------------------------------------
   * HERO CAMERA SCANNER
   * ---------------------------------------------------------------------------
   */

  return (
    <View style={styles.container}>
      {/*
       * CAMERA VIEW
       *
       * Scanner accepts QR codes only.
       *
       * Disable additional callbacks while processing
       * or when an error requires customer acknowledgement.
       */}

      <CameraView
        style={StyleSheet.absoluteFill}
        onBarcodeScanned={
          processing || error
            ? undefined
            : handleScan
        }
        barcodeScannerSettings={{
          barcodeTypes: ["qr"],
        }}
      />

      {/*
       * BACK NAVIGATION
       */}

      <Pressable
        style={styles.backButton}
        onPress={handleBack}
        accessibilityRole="button"
        accessibilityLabel="Go back"
      >
        <Text style={styles.backButtonText}>
          Back
        </Text>
      </Pressable>

      {/*
       * CUSTOMER SCANNER OVERLAY
       */}

      <View style={styles.overlay}>
        <Text style={styles.title}>
          Scan merchant QR
        </Text>

        <Text style={styles.message}>
          Point the camera at the HoloTap payment QR code.
        </Text>

        {/*
         * PROCESSING INDICATOR
         */}

        {processing && (
          <View style={styles.processingContainer}>
            <ActivityIndicator
              size="large"
              color="#ffffff"
            />

            <Text style={styles.processingText}>
              Opening payment...
            </Text>
          </View>
        )}

        {/*
         * SCAN ERROR
         */}

        {error && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>
              {error}
            </Text>

            <Pressable
              style={styles.retryButton}
              onPress={handleRetry}
              accessibilityRole="button"
            >
              <Text style={styles.buttonText}>
                Retry scan
              </Text>
            </Pressable>
          </View>
        )}
      </View>
    </View>
  );
}

/*
 * =====================================================================================
 *  HERO SCANNER STYLES
 * =====================================================================================
 */

const styles = StyleSheet.create({
  /*
   * ---------------------------------------------------------------------------
   * SCREEN LAYOUT
   * ---------------------------------------------------------------------------
   */

  container: {
    flex: 1,
    backgroundColor: "#000000",
  },

  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    backgroundColor: "#000000",
  },

  /*
   * ---------------------------------------------------------------------------
   * SCANNER OVERLAY
   * ---------------------------------------------------------------------------
   */

  overlay: {
    position: "absolute",
    left: 24,
    right: 24,
    bottom: 48,
    alignItems: "center",
  },

  title: {
    color: "#ffffff",
    fontSize: 24,
    fontWeight: "700",
    textAlign: "center",
  },

  message: {
    color: "#d1d5db",
    fontSize: 16,
    textAlign: "center",
    marginTop: 8,
  },

  /*
   * ---------------------------------------------------------------------------
   * BACK BUTTON
   * ---------------------------------------------------------------------------
   */

  backButton: {
    position: "absolute",
    top: 60,
    left: 24,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: "rgba(0,0,0,0.65)",
  },

  permissionBackButton: {
    position: "absolute",
    top: 60,
    left: 24,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: "#374151",
  },

  backButtonText: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "700",
  },

  /*
   * ---------------------------------------------------------------------------
   * PROCESSING STATE
   * ---------------------------------------------------------------------------
   */

  processingContainer: {
    marginTop: 20,
    alignItems: "center",
  },

  processingText: {
    color: "#ffffff",
    fontSize: 15,
    marginTop: 10,
    textAlign: "center",
  },

  /*
   * ---------------------------------------------------------------------------
   * ERROR STATE
   * ---------------------------------------------------------------------------
   */

  errorBox: {
    marginTop: 20,
    padding: 16,
    borderRadius: 10,
    backgroundColor: "#7f1d1d",
    width: "100%",
    alignItems: "center",
  },

  errorText: {
    color: "#ffffff",
    fontSize: 15,
    textAlign: "center",
  },

  /*
   * ---------------------------------------------------------------------------
   * ACTION BUTTONS
   * ---------------------------------------------------------------------------
   */

  button: {
    marginTop: 24,
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 10,
    backgroundColor: "#2563eb",
  },

  retryButton: {
    marginTop: 16,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: "#2563eb",
  },

  buttonText: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "700",
    textAlign: "center",
  },
});