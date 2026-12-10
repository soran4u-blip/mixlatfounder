import Link from "next/link";

export default function NotFound() {
  return (
    <div className="container-page flex flex-col items-center gap-base py-3xl text-center">
      <p className="font-headline wordmark text-vibrant-coral">404</p>
      <h1 className="font-headline text-headline-md text-deep-teal">Page not found · الصفحة غير موجودة</h1>
      <div className="flex gap-sm">
        <Link href="/en" className="btn-teal">Home</Link>
        <Link href="/ar" className="btn-ghost">الرئيسية</Link>
      </div>
    </div>
  );
}
