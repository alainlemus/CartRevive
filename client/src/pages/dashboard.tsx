import { Navbar } from "@/components/dashboard/navbar";
import { Sidebar } from "@/components/dashboard/sidebar";
import { MetricsCards } from "@/components/dashboard/metrics-cards";
import { QuickActions } from "@/components/dashboard/quick-actions";
import { AbandonedCartsTable } from "@/components/dashboard/abandoned-carts-table";

export default function Dashboard() {
  return (
    <div className="min-h-screen bg-light">
      <Navbar />
      <div className="flex">
        <Sidebar />
        <main className="flex-1 p-8">
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-dark mb-2">Dashboard</h1>
            <p className="text-medium">Monitor and recover abandoned carts from your Shopify store</p>
          </div>
          
          <MetricsCards />
          <QuickActions />
          <AbandonedCartsTable />
        </main>
      </div>
    </div>
  );
}
