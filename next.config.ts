import type { NextConfig } from "next";
const config: NextConfig = {
  basePath: "/pangea-agents",
  async redirects() {
    return [
      {
        source: "/",
        destination: "/pangea-agents",
        basePath: false,
        permanent: false,
      },
    ];
  },
};
export default config;
