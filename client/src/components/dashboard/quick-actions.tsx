import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Plus, Download, Settings } from "lucide-react";

export function QuickActions() {
  return (
    <Card className="shadow-sm border border-gray-100 p-6 mb-8">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl font-semibold text-dark">Quick Actions</h2>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Button 
          variant="outline" 
          className="flex items-center space-x-3 p-4 h-auto bg-primary/5 hover:bg-primary/10 border border-primary/20 group"
        >
          <div className="w-10 h-10 bg-primary rounded-lg flex items-center justify-center">
            <Plus className="text-white" />
          </div>
          <div className="text-left">
            <div className="font-medium text-dark group-hover:text-primary">Create Campaign</div>
            <div className="text-sm text-medium">Send recovery emails</div>
          </div>
        </Button>

        <Button 
          variant="outline" 
          className="flex items-center space-x-3 p-4 h-auto bg-secondary/5 hover:bg-secondary/10 border border-secondary/20 group"
        >
          <div className="w-10 h-10 bg-secondary rounded-lg flex items-center justify-center">
            <Download className="text-white" />
          </div>
          <div className="text-left">
            <div className="font-medium text-dark group-hover:text-secondary">Export Data</div>
            <div className="text-sm text-medium">Download cart data</div>
          </div>
        </Button>

        <Button 
          variant="outline" 
          className="flex items-center space-x-3 p-4 h-auto bg-accent/5 hover:bg-accent/10 border border-accent/20 group"
        >
          <div className="w-10 h-10 bg-accent rounded-lg flex items-center justify-center">
            <Settings className="text-white" />
          </div>
          <div className="text-left">
            <div className="font-medium text-dark group-hover:text-accent">Configure Settings</div>
            <div className="text-sm text-medium">Manage automation</div>
          </div>
        </Button>
      </div>
    </Card>
  );
}
