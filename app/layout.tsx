import type { Metadata } from "next";
import { AppProviders } from "@/context/AppProviders";
import "./globals.css";

export const metadata: Metadata = {
  title: "北大成绩查询 · Grade Recover",
  description: "在本机查看彩色成绩单和学期绩点。",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="zh-CN"><body><AppProviders>{children}</AppProviders></body></html>;
}
