import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 前に献立の画面を開いたままだったスマホでも、行き止まりにならないようにする
  async redirects() {
    return [{ source: "/calendar", destination: "/", permanent: false }];
  },
  experimental: {
    // 一度開いた画面は 30 秒間、端末側のキャッシュから即表示する（保存・削除時は router.refresh で更新）
    staleTimes: {
      dynamic: 30,
    },
  },
};

export default nextConfig;
