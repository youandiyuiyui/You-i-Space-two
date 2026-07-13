import type { Metadata, Viewport } from "next";
import { IconSprite } from "@/components/IconSprite";
import "./globals.css";

export const metadata: Metadata = {
  title: "You&i Space",
  description:
    "支援したい人と助けを求める人をつなぐ、地域の相互扶助プラットフォーム。",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ja">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Noto+Serif+JP:wght@300;400;500;600&family=Noto+Sans+JP:wght@300;400;500;700&family=Cormorant+Garamond:wght@300;400&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <IconSprite />
        <div className="app-wrap">
          <div className="phone">{children}</div>
        </div>
      </body>
    </html>
  );
}
