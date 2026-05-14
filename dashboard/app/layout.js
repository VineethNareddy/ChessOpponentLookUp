import "./globals.css";

export const metadata = {
  title: "Chess Analytics Pipeline | Opening Recommender",
  description:
    "Automated chess analytics platform powered by Lichess data. Analyze opponent weaknesses and find the best openings to play.",
  keywords: ["chess", "analytics", "opening", "lichess", "data pipeline"],
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
