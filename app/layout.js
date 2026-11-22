import './globals.css';

export const metadata = {
  title: 'VivaGo - Delivery for Kafue & beyond',
  description: 'Food, groceries, clothes, shoes and more, delivered by local riders.',
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#fe332d',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
