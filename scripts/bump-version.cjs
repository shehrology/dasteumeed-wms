const fs = require("fs");
const path = require("path");

const versionFile = path.join(process.cwd(), "src", "config", "version.ts");
let content = fs.readFileSync(versionFile, "utf8").replace(/\r\n/g, "\n");

const arrayMarker = "export const VERSION_HISTORY: VersionHistoryEntry[] = [";
const markerIdx = content.indexOf(arrayMarker);
if (markerIdx === -1) {
  console.error("ERROR: VERSION_HISTORY not found in src/config/version.ts");
  process.exit(1);
}

// Read the latest (first) version entry
const afterMarker = content.slice(markerIdx + arrayMarker.length);
const verMatch = afterMarker.match(/version:\s*['"](\d+)\.(\d+)\.(\d+)['"]/);
if (!verMatch) {
  console.error("ERROR: Could not parse latest SemVer version in VERSION_HISTORY");
  process.exit(1);
}

const major = Number(verMatch[1]);
const minor = Number(verMatch[2]);
const patch = Number(verMatch[3]) + 1;
const nextVersion = `${major}.${minor}.${patch}`;
const today = new Date().toISOString().slice(0, 10);

const newEntry = `\n  { version: '${nextVersion}', date: '${today}' },`;
content =
  content.slice(0, markerIdx + arrayMarker.length) +
  newEntry +
  content.slice(markerIdx + arrayMarker.length);

fs.writeFileSync(versionFile, content, "utf8");
console.log(`OK: Auto-bumped version to v${nextVersion} (${today})`);
