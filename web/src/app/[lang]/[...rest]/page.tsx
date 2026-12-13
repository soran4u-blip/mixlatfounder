import { notFound } from "next/navigation";

/** Any unknown address under /en or /ar shows the site's own bilingual "not found" page, with header and footer. */
export default function UnknownPage() {
  notFound();
}
