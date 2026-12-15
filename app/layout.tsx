import type { Metadata, Viewport } from "next";
import "./globals.css";
import { StoreProvider } from "@/lib/state/store";

export const metadata: Metadata = {
  title: { default: "The Water Decides · Interactive Intelligence Lab", template: "%s · The Water Decides" },
  description: "An independent, synthetic-data demonstration of governed AI and industrial water intelligence. Designed and engineered by Shashwat Kashyap.",
  robots: { index: false, follow: false },
  authors: [{ name: "Shashwat Kashyap", url: "https://shashwatkashyap.com" }],
  openGraph: { title: "The Water Decides · Interactive Intelligence Lab", description: "You have read the proposal. Now step inside it. Synthetic data; independent demonstration.", type: "website" },
};
export const viewport: Viewport = { themeColor: "#081217", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <a className="skip" href="#main">Skip to content</a>
        <StoreProvider>{children}</StoreProvider>
      </body>
    </html>
  );
}
