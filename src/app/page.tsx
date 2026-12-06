import { connection } from "next/server";
import { Dashboard } from "@/components/shell/Dashboard";

/** Home page: the single-screen dispatch ledger, rendered per request so the CSP nonce applies. */
export default async function HomePage() {
  await connection();
  return <Dashboard />;
}
