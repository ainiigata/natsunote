import type { Metadata } from "next";
import { M_PLUS_Rounded_1c } from "next/font/google";
import "./globals.css";

const rounded = M_PLUS_Rounded_1c({
  variable: "--font-rounded",
  weight: ["400", "500", "700", "800"],
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://natsunote-yamada-2026.ainiigata2.chatgpt.site"),
  title: "なつクエ｜夏休みが冒険になる",
  description: "ゴールから逆算して、遊びも学びも楽しく進む。子どもが自分から開きたくなる夏休み冒険アプリです。",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
  openGraph: {
    title: "なつクエ｜夏休みが冒険になる",
    description: "きょうの一歩が、夏の大ぼうけんになる。",
    images: ["/og.png"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ja">
      <body className={`${rounded.variable} antialiased`}>{children}</body>
    </html>
  );
}
