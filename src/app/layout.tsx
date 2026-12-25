import type { Metadata, Viewport } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import { JagaBarangProvider } from '@/context/JagaBarangContext';
import { AppShell } from '@/components/AppShell';

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-jakarta',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Jaga Barang — Pengingat Perawatan Rumah & Kendaraan',
  description:
    'Aplikasi manajemen aset dan pengingat jadwal perawatan rutin rumah tangga serta kendaraan untuk keluarga Indonesia.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#0f766e',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id" className={jakarta.variable}>
      <body className="font-sans">
        <JagaBarangProvider>
          <AppShell>{children}</AppShell>
        </JagaBarangProvider>
      </body>
    </html>
  );
}
