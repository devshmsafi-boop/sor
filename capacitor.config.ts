import type { CapacitorConfig } from "@capacitor/cli";

/**
 * SOR-AB — Capacitor
 * appId  : com.sorab.workforce
 * webDir : dist (single-file build produced by `pnpm build`)
 */
const config: CapacitorConfig = {
  appId: "com.sorab.workforce",
  appName: "SOR-AB",
  webDir: "dist",
  server: {
    androidScheme: "https",
    iosScheme: "capacitor",
    hostname: "sorab.local",
  },
  android: {
    backgroundColor: "#ffffff",
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
  ios: {
    contentInset: "always",
    backgroundColor: "#ffffff",
  },
};

export default config;
