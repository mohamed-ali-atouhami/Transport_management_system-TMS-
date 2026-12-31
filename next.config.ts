import type { NextConfig } from "next";
import path from "path";

const radixId = path.join(__dirname, "src/lib/radix-id.ts");

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
        // e.g. /{cloud_name}/image/upload/...
        pathname: "/**",
      },
    ],
  },
  // Standalone output only for `DOCKER_BUILD=1` (see Dockerfile). Vercel builds stay default.
  ...(process.env.DOCKER_BUILD === "1" ? { output: "standalone" as const } : {}),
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
