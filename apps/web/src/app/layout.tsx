import type { Metadata } from "next";
import "@fontsource/be-vietnam-pro/400.css";
import "@fontsource/be-vietnam-pro/500.css";
import "@fontsource/be-vietnam-pro/600.css";
import "@fontsource/be-vietnam-pro/700.css";
import "@fontsource/source-serif-4/500-italic.css";
import "./globals.css";
import "./editor.css";
import "./tasks.css";
import { Nav } from "@/components/studio-ui";

export const metadata: Metadata = {
  title: "Phim AI · Studio",
  description: "Viết cốt truyện, chia cảnh và cùng trợ lý AI dựng bản nháp phim ngắn của bạn.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi">
      <body>
        <div className="studio">
          <Nav />
          {children}
        </div>
      </body>
    </html>
  );
}
