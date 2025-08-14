import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { ShoppingBag, ExternalLink, CheckCircle } from "lucide-react";

export default function ShopifySetup() {
  const [shopDomain, setShopDomain] = useState("");
  const [accessToken, setAccessToken] = useState("");
  const [step, setStep] = useState(1);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const connectStoreMutation = useMutation({
    mutationFn: async (data: { shopDomain: string; accessToken: string }) => {
      const response = await apiRequest("POST", "/api/shopify/connect", data);
      return response.json();
    },
    onSuccess: () => {
      setStep(3);
      queryClient.invalidateQueries({ queryKey: ["/api/stores"] });
      toast({
        title: "¡Tienda conectada!",
        description: "Tu tienda de Shopify se conectó exitosamente",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error de conexión",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleConnect = (e: React.FormEvent) => {
    e.preventDefault();
    if (!shopDomain || !accessToken) {
      toast({
        title: "Campos requeridos",
        description: "Por favor completa todos los campos",
        variant: "destructive",
      });
      return;
    }
    connectStoreMutation.mutate({ shopDomain, accessToken });
  };

  return (
    <div className="min-h-screen bg-light p-4">
      <div className="max-w-4xl mx-auto">
        <div className="text-center mb-8">
          <div className="flex items-center justify-center space-x-2 mb-4">
            <div className="w-12 h-12 bg-primary rounded-lg flex items-center justify-center">
              <ShoppingBag className="text-white" size={24} />
            </div>
            <span className="text-3xl font-bold text-dark">Configurar Shopify</span>
          </div>
          <p className="text-medium text-lg">Conecta tu tienda para empezar a recuperar carritos abandonados</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {/* Step 1: Instructions */}
          <Card className={`${step === 1 ? 'ring-2 ring-primary' : ''}`}>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <span className="w-8 h-8 bg-primary text-white rounded-full flex items-center justify-center text-sm">1</span>
                <span>Crear App Privada</span>
              </CardTitle>
              <CardDescription>
                Crea una aplicación privada en tu tienda de Shopify
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="text-sm text-medium space-y-2">
                <p>1. Ve a tu panel de Shopify</p>
                <p>2. Configuración → Apps y canales de venta</p>
                <p>3. Desarrollar aplicaciones → Crear una app</p>
                <p>4. Configura los permisos:</p>
                <ul className="list-disc list-inside ml-4 space-y-1">
                  <li>Carritos abandonados: Lectura</li>
                  <li>Clientes: Lectura</li>
                  <li>Descuentos: Escritura</li>
                  <li>Pedidos: Lectura</li>
                </ul>
              </div>
              <Button 
                variant="outline" 
                onClick={() => window.open('https://admin.shopify.com/settings/apps', '_blank')}
                className="w-full"
              >
                <ExternalLink className="mr-2" size={16} />
                Abrir Shopify Admin
              </Button>
            </CardContent>
          </Card>

          {/* Step 2: Connect Store */}
          <Card className={`${step === 2 ? 'ring-2 ring-primary' : ''}`}>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <span className="w-8 h-8 bg-primary text-white rounded-full flex items-center justify-center text-sm">2</span>
                <span>Conectar Tienda</span>
              </CardTitle>
              <CardDescription>
                Ingresa los datos de tu tienda de Shopify
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleConnect} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="shop-domain">Dominio de la tienda</Label>
                  <Input
                    id="shop-domain"
                    placeholder="mi-tienda.myshopify.com"
                    value={shopDomain}
                    onChange={(e) => setShopDomain(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="access-token">Token de acceso</Label>
                  <Input
                    id="access-token"
                    type="password"
                    placeholder="shpat_..."
                    value={accessToken}
                    onChange={(e) => setAccessToken(e.target.value)}
                    required
                  />
                </div>
                <Button 
                  type="submit" 
                  className="w-full" 
                  disabled={connectStoreMutation.isPending}
                  onClick={() => setStep(2)}
                >
                  {connectStoreMutation.isPending ? "Conectando..." : "Conectar Tienda"}
                </Button>
              </form>
            </CardContent>
          </Card>

          {/* Step 3: Success */}
          <Card className={`${step === 3 ? 'ring-2 ring-secondary' : ''}`}>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <span className="w-8 h-8 bg-secondary text-white rounded-full flex items-center justify-center text-sm">3</span>
                <span>¡Listo!</span>
              </CardTitle>
              <CardDescription>
                Tu tienda está conectada y lista
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {step === 3 ? (
                <>
                  <div className="flex items-center space-x-2 text-secondary">
                    <CheckCircle size={20} />
                    <span className="font-medium">Tienda conectada exitosamente</span>
                  </div>
                  <Alert>
                    <AlertDescription>
                      Tu webhook está configurado y empezarás a recibir carritos abandonados automáticamente.
                    </AlertDescription>
                  </Alert>
                  <Button className="w-full" onClick={() => window.location.href = '/campaigns'}>
                    Crear Primera Campaña
                  </Button>
                </>
              ) : (
                <div className="text-center text-medium">
                  <p>Completa los pasos anteriores para activar tu tienda</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <Alert className="mt-8">
          <AlertDescription>
            <strong>Seguridad:</strong> Tus tokens de acceso están encriptados y se almacenan de forma segura. 
            Solo se usan para sincronizar datos de carritos y crear descuentos automáticos.
          </AlertDescription>
        </Alert>
      </div>
    </div>
  );
}