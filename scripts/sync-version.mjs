#!/usr/bin/env node
/**
 * Propagates package.json version to the Android (and iOS) native projects.
 *   node scripts/sync-version.mjs            → uses package.json version
 *   node scripts/sync-version.mjs 1.4.2      → sets package.json then syncs
 */
import { readFile, writeFile } from "node:fs/promises";

const pkgPath = new URL("../package.json", import.meta.url);
const pkg = JSON.parse(await readFile(pkgPath, "utf8"));
const target = process.argv[2];

if (target) {
  pkg.version = target;
  await writeFile(pkgPath, JSON.stringify(pkg, null, 2) + "\n");
}

const [major, minor, patch] = String(pkg.version).split(/[.-]/).map((n) => parseInt(n, 10) || 0);
const versionCode = major * 10000 + minor * 100 + patch;

try {
  const gradlePath = new URL("../android/app/build.gradle", import.meta.url);
  let gradle = await readFile(gradlePath, "utf8");
  gradle = gradle
    .replace(/versionCode\s+\d+/, `versionCode ${versionCode}`)
    .replace(/versionName\s+"[^"]*"/, `versionName "${pkg.version}"`);
  await writeFile(gradlePath, gradle);
  console.log(`✓ Android versionCode=${versionCode} versionName=${pkg.version}`);
} catch {
  console.log("• android/ not generated yet — run `pnpm cap:add:android` first.");
}

try {
  const pbxPath = new URL("../ios/App/App/Info.plist", import.meta.url);
  let plist = await readFile(pbxPath, "utf8");
  plist = plist.replace(
    /(<key>CFBundleShortVersionString<\/key>\s*<string>)[^<]*(<\/string>)/,
    `$1${pkg.version}$2`
  );
  await writeFile(pbxPath, plist);
  console.log(`✓ iOS CFBundleShortVersionString=${pkg.version}`);
} catch {
  /* ios/ not generated */
}

console.log(`SOR-AB ${pkg.version} (build ${versionCode})`);
