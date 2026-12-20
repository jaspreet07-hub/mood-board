import "./globals.css";
import Nav from "../components/Nav";

export const metadata = { title: "Mood Board", description: "Collect artworks that inspire your next project." };

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400;12..96,600;12..96,800&display=swap" rel="stylesheet" />
      </head>
      <body><Nav /><main>{children}</main></body>
    </html>
  );
}
