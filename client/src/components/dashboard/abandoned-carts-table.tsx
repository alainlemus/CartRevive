import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Search, User, MoreHorizontal } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { LoadingOverlay } from "@/components/ui/loading-overlay";

interface CartItem {
  id: string;
  storeId: string;
  shopifyCartId: string;
  customerEmail: string;
  customerName?: string;
  cartValue: string;
  itemCount: number;
  items: any[];
  abandonedAt: string;
  status: string;
  emailsSent: number;
  lastEmailSent?: string;
  recoveredAt?: string;
}

export function AbandonedCartsTable() {
  const [searchTerm, setSearchTerm] = useState("");
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: carts = [], isLoading } = useQuery<CartItem[]>({
    queryKey: ["/api/abandoned-carts"],
  });

  const sendEmailMutation = useMutation({
    mutationFn: async (cartId: string) => {
      const response = await apiRequest("POST", "/api/send-recovery-email", { cartId });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/abandoned-carts"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/metrics"] });
      toast({
        title: "Success!",
        description: "Recovery email sent successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const filteredCarts = carts.filter((cart: any) =>
    cart.customerEmail?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    cart.customerName?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getStatusColor = (status: string) => {
    switch (status) {
      case "not_contacted":
        return "bg-yellow-100 text-yellow-800";
      case "email_sent":
        return "bg-blue-100 text-blue-800";
      case "recovered":
        return "bg-green-100 text-green-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case "not_contacted":
        return "Not Contacted";
      case "email_sent":
        return "Email Sent";
      case "recovered":
        return "Recovered";
      default:
        return status;
    }
  };

  const formatTimeAgo = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffInHours = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60));
    
    if (diffInHours < 24) {
      return `${diffInHours} hour${diffInHours !== 1 ? 's' : ''} ago`;
    } else {
      const diffInDays = Math.floor(diffInHours / 24);
      return `${diffInDays} day${diffInDays !== 1 ? 's' : ''} ago`;
    }
  };

  if (isLoading) {
    return <LoadingOverlay message="Loading abandoned carts..." />;
  }

  return (
    <>
      <Card className="shadow-sm border border-gray-100">
        <div className="p-6 border-b border-gray-100">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold text-dark">Recent Abandoned Carts</h2>
            <Button variant="link" className="text-primary hover:text-primary/80 text-sm font-medium">
              View All
            </Button>
          </div>
          
          <div className="flex items-center space-x-4">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-medium" size={16} />
              <Input
                type="text"
                placeholder="Search by customer email or cart ID..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="All Timeframes" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Timeframes</SelectItem>
                <SelectItem value="24h">Last 24 hours</SelectItem>
                <SelectItem value="week">Last week</SelectItem>
                <SelectItem value="month">Last month</SelectItem>
              </SelectContent>
            </Select>
            <Select>
              <SelectTrigger className="w-40">
                <SelectValue placeholder="All Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="not_contacted">Not Contacted</SelectItem>
                <SelectItem value="email_sent">Email Sent</SelectItem>
                <SelectItem value="recovered">Recovered</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-gray-50">
                <TableHead className="text-xs font-medium text-medium uppercase tracking-wider">Customer</TableHead>
                <TableHead className="text-xs font-medium text-medium uppercase tracking-wider">Cart Value</TableHead>
                <TableHead className="text-xs font-medium text-medium uppercase tracking-wider">Items</TableHead>
                <TableHead className="text-xs font-medium text-medium uppercase tracking-wider">Abandoned</TableHead>
                <TableHead className="text-xs font-medium text-medium uppercase tracking-wider">Status</TableHead>
                <TableHead className="text-xs font-medium text-medium uppercase tracking-wider">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="divide-y divide-gray-100">
              {filteredCarts.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-medium">
                    No abandoned carts found
                  </TableCell>
                </TableRow>
              ) : (
                filteredCarts.map((cart: any) => (
                  <TableRow key={cart.id} className="hover:bg-gray-50 transition-colors">
                    <TableCell>
                      <div className="flex items-center space-x-3">
                        <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center">
                          <User className="text-medium" size={14} />
                        </div>
                        <div>
                          <div className="font-medium text-dark">
                            {cart.customerName || "Unknown Customer"}
                          </div>
                          <div className="text-sm text-medium">{cart.customerEmail}</div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="font-medium text-dark">
                        ${parseFloat(cart.cartValue).toFixed(2)}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="text-dark">{cart.itemCount} items</div>
                      <div className="text-sm text-medium">
                        {cart.items?.[0]?.title || "Various items"}
                        {cart.itemCount > 1 && "..."}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="text-dark">{formatTimeAgo(cart.abandonedAt)}</div>
                    </TableCell>
                    <TableCell>
                      <Badge className={getStatusColor(cart.status)}>
                        {getStatusText(cart.status)}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center space-x-2">
                        {cart.status === "not_contacted" ? (
                          <Button
                            variant="link"
                            size="sm"
                            className="text-primary hover:text-primary/80 text-sm font-medium p-0"
                            onClick={() => sendEmailMutation.mutate(cart.id)}
                            disabled={sendEmailMutation.isPending}
                          >
                            {sendEmailMutation.isPending ? "Sending..." : "Send Email"}
                          </Button>
                        ) : cart.status === "recovered" ? (
                          <Button variant="link" size="sm" className="text-secondary hover:text-secondary/80 text-sm font-medium p-0">
                            View Order
                          </Button>
                        ) : (
                          <Button variant="link" size="sm" className="text-medium hover:text-dark text-sm font-medium p-0">
                            View Details
                          </Button>
                        )}
                        <Button variant="ghost" size="sm" className="text-medium hover:text-dark p-1">
                          <MoreHorizontal size={16} />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        <div className="px-6 py-4 border-t border-gray-100">
          <div className="flex items-center justify-between">
            <div className="text-sm text-medium">
              Showing 1 to {filteredCarts.length} of {carts.length} results
            </div>
            <div className="flex items-center space-x-2">
              <Button variant="outline" size="sm">
                Previous
              </Button>
              <Button size="sm">1</Button>
              <Button variant="outline" size="sm">2</Button>
              <Button variant="outline" size="sm">3</Button>
              <Button variant="outline" size="sm">
                Next
              </Button>
            </div>
          </div>
        </div>
      </Card>

      {sendEmailMutation.isPending && <LoadingOverlay message="Sending recovery email..." />}
    </>
  );
}
