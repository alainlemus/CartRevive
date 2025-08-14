import { useQuery } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { ShoppingCart, RotateCcw, DollarSign, Mail } from "lucide-react";

interface MetricsData {
  totalAbandoned: number;
  totalRecovered: number;
  totalRevenue: string;
  totalEmails: number;
}

export function MetricsCards() {
  const { data: metrics, isLoading } = useQuery<MetricsData>({
    queryKey: ["/api/dashboard/metrics"],
  });

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        {[...Array(4)].map((_, i) => (
          <Card key={i} className="p-6 animate-pulse">
            <div className="h-20 bg-gray-200 rounded"></div>
          </Card>
        ))}
      </div>
    );
  }

  const recoveryRate = (metrics?.totalAbandoned ?? 0) > 0 
    ? Math.round(((metrics?.totalRecovered ?? 0) / (metrics?.totalAbandoned ?? 0)) * 100)
    : 0;

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
      <Card className="p-6 shadow-sm border border-gray-100">
        <div className="flex items-center justify-between mb-4">
          <div className="w-12 h-12 bg-red-50 rounded-lg flex items-center justify-center">
            <ShoppingCart className="text-red-500 text-xl" />
          </div>
          <span className="text-xs font-medium text-red-500 bg-red-50 px-2 py-1 rounded-full">
            +12%
          </span>
        </div>
        <h3 className="text-2xl font-bold text-dark mb-1">
          {metrics?.totalAbandoned || 0}
        </h3>
        <p className="text-sm text-medium">Abandoned Carts</p>
        <p className="text-xs text-medium mt-1">Last 30 days</p>
      </Card>

      <Card className="p-6 shadow-sm border border-gray-100">
        <div className="flex items-center justify-between mb-4">
          <div className="w-12 h-12 bg-secondary/10 rounded-lg flex items-center justify-center">
            <RotateCcw className="text-secondary text-xl" />
          </div>
          <span className="text-xs font-medium text-secondary bg-green-50 px-2 py-1 rounded-full">
            +8%
          </span>
        </div>
        <h3 className="text-2xl font-bold text-dark mb-1">
          {metrics?.totalRecovered || 0}
        </h3>
        <p className="text-sm text-medium">Recovered Carts</p>
        <p className="text-xs text-medium mt-1">{recoveryRate}% recovery rate</p>
      </Card>

      <Card className="p-6 shadow-sm border border-gray-100">
        <div className="flex items-center justify-between mb-4">
          <div className="w-12 h-12 bg-accent/10 rounded-lg flex items-center justify-center">
            <DollarSign className="text-accent text-xl" />
          </div>
          <span className="text-xs font-medium text-accent bg-yellow-50 px-2 py-1 rounded-full">
            +15%
          </span>
        </div>
        <h3 className="text-2xl font-bold text-dark mb-1">
          ${parseFloat(metrics?.totalRevenue || "0").toLocaleString()}
        </h3>
        <p className="text-sm text-medium">Recovered Revenue</p>
        <p className="text-xs text-medium mt-1">This month</p>
      </Card>

      <Card className="p-6 shadow-sm border border-gray-100">
        <div className="flex items-center justify-between mb-4">
          <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center">
            <Mail className="text-primary text-xl" />
          </div>
          <span className="text-xs font-medium text-primary bg-indigo-50 px-2 py-1 rounded-full">
            +5%
          </span>
        </div>
        <h3 className="text-2xl font-bold text-dark mb-1">
          {metrics?.totalEmails || 0}
        </h3>
        <p className="text-sm text-medium">Recovery Emails</p>
        <p className="text-xs text-medium mt-1">22% open rate</p>
      </Card>
    </div>
  );
}
