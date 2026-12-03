import './globals.css';
import SessionProviderWrapper from '@/components/SessionProviderWrapper.jsx';

export const metadata = {
  title: 'STEP–12 Art · Our creative corner',
  description:
    'Explore artwork by STEP–12 interns. Share your creations and discover each artist’s collection.',
  icons: { icon: '/step-logo.svg' },
};

export const viewport = { themeColor: '#6d28d9' };

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <SessionProviderWrapper>{children}</SessionProviderWrapper>
      </body>
    </html>
  );
}
