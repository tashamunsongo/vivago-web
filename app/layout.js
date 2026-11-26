import './globals.css';
import BottomNav from '../components/BottomNav';
import PwaSetup from '../components/PwaSetup';

export const metadata = {
  title: 'VivaGo - Delivery for Kafue & beyond',
  description: 'Food, groceries, clothes, shoes and more, delivered by local riders.',
  appleWebApp: { capable: true, title: 'VivaGo', statusBarStyle: 'default' },
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#fe332d',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        {children}
        <BottomNav />
        <PwaSetup />
      </body>
    </html>
  );
}
