import type { NextConfig } from "next";
import path from "path";

const radixId = path.join(__dirname, "src/lib/radix-id.ts");

const nextConfig: NextConfig = {
  turbopack: {
    resolveAlias: {
      "@radix-ui/react-id": "./src/lib/radix-id.ts",
    },
  },
  webpack: (config) => {
    config.resolve.alias["@radix-ui/react-id"] = radixId;
    return config;
  },
};

export default nextConfig;
