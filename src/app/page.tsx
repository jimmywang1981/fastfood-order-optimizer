import { IntroSplash } from "@/components/IntroSplash";
import OrderApp from "@/components/OrderApp";

export default function Home() {
  return (
    <main className="min-h-screen bg-zinc-50">
      <OrderApp />
      <IntroSplash />
    </main>
  );
}
