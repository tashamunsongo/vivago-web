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

// Sets the saved (or device) theme before the page paints, so there is no flash.
const THEME_SCRIPT = "try{var t=localStorage.getItem('vivago-theme');if(!t&&matchMedia('(prefers-color-scheme: dark)').matches)t='dark';if(t)document.documentElement.dataset.theme=t}catch(e){}";

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        {children}
        <BottomNav />
        <PwaSetup />
      </body>
    </html>
  );
}
