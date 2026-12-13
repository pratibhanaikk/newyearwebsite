import "./globals.css";

export const metadata = {
  title: "recapreel - turn your photos into a year recap video",
  description: "Add up to six photos and get a short, shareable recap video.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
