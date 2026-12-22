import type { Metadata } from "next";
import "@fontsource-variable/noto-sans/wght.css";
import "./globals.css";
import "./farm.css";
import "./rotation.css";
import "./time.css";
import { Providers } from "@/components/Providers";

export const metadata: Metadata = {
  title: "AgriCascade",
  description:
    "AgriCascade: сигнал по засухе для поля · Танап үшін құрғақшылық сигналы · Drought signal for a field",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}