import type { NextConfig } from "next";
const config: NextConfig = {
  basePath: "/pangea-agents",
  async headers() {
    return [{ source: "/:path*", headers: [{ key: "Referrer-Policy", value: "no-referrer" }] }];
  },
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
