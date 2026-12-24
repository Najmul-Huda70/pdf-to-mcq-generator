import { Inter, Hind_Siliguri } from "next/font/google";
import Nav from "./nav";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--latin" });
const bangla = Hind_Siliguri({ subsets: ["bengali"], weight: ["400", "700"], variable: "--bangla" });

export const metadata = { title: "MCQ Prep", description: "English MCQ practice for job exams" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="bn" className={`${inter.variable} ${bangla.variable}`} suppressHydrationWarning>
      <body>
        <Nav />
        <main>{children}</main>
      </body>
    </html>
  );
}
