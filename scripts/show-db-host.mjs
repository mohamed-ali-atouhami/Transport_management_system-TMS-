import fs from "fs";

function hostOf(file) {
  if (!fs.existsSync(file)) return `${file}: missing`;
  const text = fs.readFileSync(file, "utf8");
  const lines = text.split(/\r?\n/).filter((line) => /^(DATABASE_URL|DATABASE_URL_UNPOOLED)=/.test(line));
  if (lines.length === 0) return "no database keys";
  return lines
    .map((line) => {
      const index = line.indexOf("=");
      const key = line.slice(0, index);
      const value = line.slice(index + 1).trim().replace(/^['"]|['"]$/g, "");
      try {
        const url = new URL(value);
        return `${key} host=${url.hostname} db=${url.pathname}`;
      } catch {
        return `${key} unparsed`;
      }
    })
    .join(" | ");
}

console.log(`.env ${hostOf(".env")}`);
console.log(`.env.local ${hostOf(".env.local")}`);
