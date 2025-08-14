import { Button } from "@/components/ui/button";
import { useAuth, useLogout } from "@/lib/auth";
import { ShoppingCart, Bell, User } from "lucide-react";

export function Navbar() {
  const { data } = useAuth();
  const user = data?.user;
  const logoutMutation = useLogout();

  return (
    <nav className="bg-white shadow-sm border-b border-gray-200 px-6 py-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
              <ShoppingCart className="text-white text-sm" />
            </div>
            <span className="text-xl font-bold text-dark">CartRevive</span>
          </div>
        </div>
        
        <div className="flex items-center space-x-4">
          <Button variant="ghost" size="sm" className="relative p-2 text-medium hover:text-dark transition-colors">
            <Bell className="h-5 w-5" />
            <span className="absolute -top-1 -right-1 w-3 h-3 bg-red-500 rounded-full"></span>
          </Button>
          
          <div className="flex items-center space-x-3">
            <div className="text-right">
              <div className="text-sm font-medium text-dark">{user?.username}</div>
              <div className="text-xs text-medium">Store Owner</div>
            </div>
            <div className="w-8 h-8 rounded-full bg-gray-300 flex items-center justify-center">
              <User className="text-medium text-sm" />
            </div>
            <Button 
              variant="outline" 
              size="sm"
              onClick={() => logoutMutation.mutate()}
              disabled={logoutMutation.isPending}
            >
              {logoutMutation.isPending ? "..." : "Logout"}
            </Button>
          </div>
        </div>
      </div>
    </nav>
  );
}
