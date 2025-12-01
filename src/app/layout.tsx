import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Adtool Refactor Challenge',
  description: 'Facebook pages management refactor challenge',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body style={{ margin: 0, padding: 0, backgroundColor: '#0a0a0a' }}>
        {children}
      </body>
    </html>
  );
}
