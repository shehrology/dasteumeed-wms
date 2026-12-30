const fs = require("fs");
const path = require("path");

// Skip auto-bump on Cloudflare Pages / CI so live site matches local PowerShell version exactly
if (process.env.CF_PAGES || process.env.CI) {
  console.log("INFO: CI/Cloudflare Pages build detected — skipping version auto-bump.");
  process.exit(0);
}

const versionFile = path.join(process.cwd(), "src", "config", "version.ts");
let content = fs.readFileSync(versionFile, "utf8").replace(/\r\n/g, "\n");

const arrayStart = "export const VERSION_HISTORY: VersionHistoryEntry[] = [";
const startIdx = content.indexOf(arrayStart);
if (startIdx === -1) {
  console.error("ERROR: VERSION_HISTORY not found in src/config/version.ts");
  process.exit(1);
}

const endIdx = content.indexOf("];", startIdx);
if (endIdx === -1) {
  console.error("ERROR: Closing ]; not found for VERSION_HISTORY");
  process.exit(1);
}

const block = content.slice(startIdx, endIdx + 2);
const verMatch = block.match(/version:\s*['"](\d+)\.(\d+)\.(\d+)['"]/);
if (!verMatch) {
  console.error("ERROR: Could not parse latest SemVer version in VERSION_HISTORY");
  process.exit(1);
}

const major = Number(verMatch[1]);
const minor = Number(verMatch[2]);
const patch = Number(verMatch[3]) + 1;
const nextVersion = `${major}.${minor}.${patch}`;
const today = new Date().toISOString().slice(0, 10);

const newBlock = `${arrayStart}\n  { version: '${nextVersion}', date: '${today}' },\n];`;
content = content.slice(0, startIdx) + newBlock + content.slice(endIdx + 2);

fs.writeFileSync(versionFile, content, "utf8");
console.log(`OK: Auto-bumped version to v${nextVersion} (${today})`);