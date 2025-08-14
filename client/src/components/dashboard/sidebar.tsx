import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { 
  BarChart3, 
  ShoppingCart, 
  Mail, 
  TrendingUp, 
  Settings,
  Crown,
  Store,
  Megaphone
} from "lucide-react";

export function Sidebar() {
  return (
    <aside className="w-64 bg-white shadow-sm border-r border-gray-200 min-h-screen relative">
      <div className="p-6">
        <nav className="space-y-2">
          <Link href="/">
            <a className="flex items-center space-x-3 px-4 py-3 text-primary bg-indigo-50 rounded-lg font-medium">
              <BarChart3 size={20} />
              <span>Dashboard</span>
            </a>
          </Link>
          <Link href="/shopify-setup">
            <a className="flex items-center space-x-3 px-4 py-3 text-medium hover:text-dark hover:bg-gray-50 rounded-lg transition-colors">
              <Store size={20} />
              <span>Configurar Shopify</span>
            </a>
          </Link>
          <Link href="/campaigns">
            <a className="flex items-center space-x-3 px-4 py-3 text-medium hover:text-dark hover:bg-gray-50 rounded-lg transition-colors">
              <Megaphone size={20} />
              <span>Campañas</span>
            </a>
          </Link>
          <a href="#" className="flex items-center space-x-3 px-4 py-3 text-medium hover:text-dark hover:bg-gray-50 rounded-lg transition-colors">
            <ShoppingCart size={20} />
            <span>Carritos Abandonados</span>
          </a>
          <a href="#" className="flex items-center space-x-3 px-4 py-3 text-medium hover:text-dark hover:bg-gray-50 rounded-lg transition-colors">
            <Mail size={20} />
            <span>Emails de Recuperación</span>
          </a>
          <a href="#" className="flex items-center space-x-3 px-4 py-3 text-medium hover:text-dark hover:bg-gray-50 rounded-lg transition-colors">
            <TrendingUp size={20} />
            <span>Analíticas</span>
          </a>
          <a href="#" className="flex items-center space-x-3 px-4 py-3 text-medium hover:text-dark hover:bg-gray-50 rounded-lg transition-colors">
            <Settings size={20} />
            <span>Configuración</span>
          </a>
        </nav>
      </div>
      
      <div className="absolute bottom-0 left-0 right-0 p-6 border-t border-gray-200">
        <div className="bg-gradient-to-r from-primary to-secondary p-4 rounded-lg text-white">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium">Pro Plan</span>
            <Crown className="text-accent" size={16} />
          </div>
          <div className="text-xs opacity-90 mb-3">5 days left in trial</div>
          <Link href="/subscribe">
            <Button className="w-full bg-white text-primary text-sm font-medium py-2 px-4 rounded-md hover:bg-gray-50 transition-colors">
              Upgrade Now
            </Button>
          </Link>
        </div>
      </div>
    </aside>
  );
}
