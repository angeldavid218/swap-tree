import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {},
  webpack: (config, { isServer }) => {
    // Handle WASM files
    config.experiments = {
      ...config.experiments,
      asyncWebAssembly: true,
      layers: true,
    };

    // Fix for WASM files in node_modules
    if (!isServer) {
      // Use browser field from package.json
      config.resolve.mainFields = ["browser", "module", "main"];

      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        path: false,
        crypto: false,
      };
    }

    // Handle WASM file loading - allow WASM imports from node_modules
    config.module.rules.push({
      test: /\.wasm$/,
      type: "asset/resource",
      generator: {
        filename: "static/wasm/[name].[hash][ext]",
      },
    });

    // Ensure WASM files from node_modules are properly resolved
    config.resolve.extensionAlias = {
      ".wasm": [".wasm"],
    };

    return config;
  },
};

export default nextConfig;
