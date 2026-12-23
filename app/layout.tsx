import "./globals.css";

export const metadata = { title: "MCQ Practice", description: "English MCQ practice for job exams" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <nav><a href="/">MCQ Practice</a><a href="/admin">Admin</a></nav>
        <main>{children}</main>
      </body>
    </html>
  );
}
