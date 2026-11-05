import type { Metadata } from 'next';
import './globals.css';
export const metadata:Metadata={title:'ALMA · Hotel Booking',description:'Бронирование номеров и управление отелем — BIS Hotel Booking System'};
export default function RootLayout({children}:{children:React.ReactNode}) { return <html lang="ru"><body>{children}</body></html>; }
