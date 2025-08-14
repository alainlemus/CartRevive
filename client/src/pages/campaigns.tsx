import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Mail, MessageCircle, Clock, Percent, DollarSign, Plus, Edit, Trash2, Send, TestTube } from "lucide-react";

interface Campaign {
  id: string;
  name: string;
  type: string;
  trigger: string;
  discountEnabled: boolean;
  discountType?: string;
  discountValue?: string;
  discountDuration?: number;
  isActive: boolean;
  createdAt: string;
}

export default function Campaigns() {
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [showTestForm, setShowTestForm] = useState(false);
  const [testData, setTestData] = useState({
    email: "",
    testType: "welcome",
  });
  const [formData, setFormData] = useState({
    name: "",
    type: "email",
    trigger: "1_hour",
    template: "",
    discountEnabled: false,
    discountType: "percentage",
    discountValue: "",
    discountDuration: 24,
  });

  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: campaigns = [], isLoading } = useQuery<Campaign[]>({
    queryKey: ["/api/campaigns"],
  });

  const createCampaignMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await apiRequest("POST", "/api/campaigns", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/campaigns"] });
      setShowCreateForm(false);
      setFormData({
        name: "",
        type: "email",
        trigger: "1_hour",
        template: "",
        discountEnabled: false,
        discountType: "percentage",
        discountValue: "",
        discountDuration: 24,
      });
      toast({
        title: "Campaña creada",
        description: "La campaña se creó exitosamente",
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

  const testCampaignMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await apiRequest("POST", "/api/test-campaign", data);
      return response.json();
    },
    onSuccess: (data) => {
      setShowTestForm(false);
      setTestData({ email: "", testType: "welcome" });
      toast({
        title: "Email de prueba enviado",
        description: `Email enviado exitosamente. Código de descuento: ${data.discountCode}`,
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createCampaignMutation.mutate(formData);
  };

  const handleTestSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!testData.email) {
      toast({
        title: "Email requerido",
        description: "Por favor ingresa un email para la prueba",
        variant: "destructive",
      });
      return;
    }
    testCampaignMutation.mutate(testData);
  };

  const getDefaultTemplate = (type: string, trigger: string) => {
    if (type === "email") {
      switch (trigger) {
        case "1_hour":
          return "¡Hola {{customer_name}}! 👋\n\nNotamos que dejaste algunos artículos increíbles en tu carrito. ¡No los pierdas!\n\n{{cart_items}}\n\nTotal: ${{cart_total}}\n\n{{#discount_code}}\n🎉 ¡Oferta especial! Usa el código {{discount_code}} y obtén {{discount_value}} de descuento. ¡Solo por tiempo limitado!\n{{/discount_code}}\n\n[Finalizar Compra]({{checkout_url}})\n\nGracias,\nTu equipo de {{shop_name}}";
        case "24_hours":
          return "Hola {{customer_name}},\n\n¿Sigues pensando en esos artículos que agregaste ayer? Los tenemos reservados para ti:\n\n{{cart_items}}\n\n{{#discount_code}}\n💝 Como agradecimiento por tu paciencia, aquí tienes un descuento especial: {{discount_code}} ({{discount_value}} OFF)\n{{/discount_code}}\n\n[Completar mi pedido]({{checkout_url}})\n\nSi tienes alguna pregunta, responde a este email.\n\nSaludos cordiales,\n{{shop_name}}";
        case "3_days":
          return "{{customer_name}}, ¡última oportunidad! 🚨\n\nHan pasado 3 días desde que agregaste estos productos a tu carrito:\n\n{{cart_items}}\n\nLos stocks están limitados y no queremos que te quedes sin ellos.\n\n{{#discount_code}}\n🔥 ¡ÚLTIMA OPORTUNIDAD! Código {{discount_code}} para {{discount_value}} de descuento. Expira en {{discount_hours}} horas.\n{{/discount_code}}\n\n[¡Comprar ahora!]({{checkout_url}})\n\n{{shop_name}}";
        default:
          return "¡Hola! Completa tu compra con un descuento especial.";
      }
    } else if (type === "whatsapp") {
      switch (trigger) {
        case "1_hour":
          return "¡Hola {{customer_name}}! 👋\n\nTienes productos esperándote:\n{{cart_items}}\n\n{{#discount_code}}\n🎁 Código de descuento: *{{discount_code}}*\nDescuento: {{discount_value}}\n⏰ Válido por {{discount_hours}} horas\n{{/discount_code}}\n\n👆 Toca aquí para completar tu compra:\n{{checkout_url}}";
        case "24_hours":
          return "Hola {{customer_name}} 😊\n\n¿Aún interesado en tu carrito?\n\n{{cart_items}}\n\n{{#discount_code}}\n💰 Descuento especial: *{{discount_code}}*\n{{discount_value}} OFF\n{{/discount_code}}\n\nFinalizar compra: {{checkout_url}}";
        case "3_days":
          return "⚡ ¡ÚLTIMA OPORTUNIDAD!\n\nHola {{customer_name}}, stocks limitados:\n\n{{cart_items}}\n\n{{#discount_code}}\n🔥 URGENTE: {{discount_code}}\n{{discount_value}} de descuento\nExpira en {{discount_hours}}h\n{{/discount_code}}\n\n¡Compra ya! {{checkout_url}}";
        default:
          return "¡Completa tu compra con descuento especial!";
      }
    }
    return "";
  };

  const getTriggerText = (trigger: string) => {
    switch (trigger) {
      case "immediate": return "Inmediato";
      case "1_hour": return "1 hora después";
      case "24_hours": return "24 horas después";
      case "3_days": return "3 días después";
      default: return trigger;
    }
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case "email": return <Mail size={16} className="text-blue-500" />;
      case "whatsapp": return <MessageCircle size={16} className="text-green-500" />;
      default: return <Mail size={16} />;
    }
  };

  return (
    <div className="min-h-screen bg-light p-4">
      <div className="max-w-6xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold text-dark">Campañas de Recuperación</h1>
            <p className="text-medium">Configura emails y mensajes automáticos para recuperar carritos abandonados</p>
          </div>
          <Button onClick={() => setShowCreateForm(true)} className="flex items-center space-x-2">
            <Plus size={16} />
            <span>Nueva Campaña</span>
          </Button>
        </div>

        {showCreateForm && (
          <Card className="mb-8">
            <CardHeader>
              <CardTitle>Crear Nueva Campaña</CardTitle>
              <CardDescription>
                Configura una campaña automática para recuperar carritos abandonados
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <Label htmlFor="name">Nombre de la campaña</Label>
                    <Input
                      id="name"
                      placeholder="Ej: Recordatorio 1 hora"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="type">Tipo de mensaje</Label>
                    <Select value={formData.type} onValueChange={(value) => setFormData({ ...formData, type: value })}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="email">📧 Email</SelectItem>
                        <SelectItem value="whatsapp">💬 WhatsApp</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="trigger">Cuándo enviar</Label>
                    <Select value={formData.trigger} onValueChange={(value) => setFormData({ ...formData, trigger: value })}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="immediate">Inmediatamente</SelectItem>
                        <SelectItem value="1_hour">1 hora después</SelectItem>
                        <SelectItem value="24_hours">24 horas después</SelectItem>
                        <SelectItem value="3_days">3 días después</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label className="flex items-center space-x-2">
                      <span>Incluir descuento</span>
                      <Switch
                        checked={formData.discountEnabled}
                        onCheckedChange={(checked) => setFormData({ ...formData, discountEnabled: checked })}
                      />
                    </Label>
                  </div>
                </div>

                {formData.discountEnabled && (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 bg-yellow-50 rounded-lg border border-yellow-200">
                    <div className="space-y-2">
                      <Label htmlFor="discount-type">Tipo de descuento</Label>
                      <Select value={formData.discountType} onValueChange={(value) => setFormData({ ...formData, discountType: value })}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="percentage">Porcentaje (%)</SelectItem>
                          <SelectItem value="fixed_amount">Cantidad fija ($)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="discount-value">Valor del descuento</Label>
                      <div className="relative">
                        <Input
                          id="discount-value"
                          placeholder={formData.discountType === "percentage" ? "10" : "50"}
                          value={formData.discountValue}
                          onChange={(e) => setFormData({ ...formData, discountValue: e.target.value })}
                          required={formData.discountEnabled}
                        />
                        <div className="absolute right-3 top-1/2 transform -translate-y-1/2 text-medium">
                          {formData.discountType === "percentage" ? <Percent size={16} /> : <DollarSign size={16} />}
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="discount-duration">Validez (horas)</Label>
                      <Input
                        id="discount-duration"
                        type="number"
                        placeholder="24"
                        value={formData.discountDuration}
                        onChange={(e) => setFormData({ ...formData, discountDuration: parseInt(e.target.value) })}
                        required={formData.discountEnabled}
                      />
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <Label htmlFor="template">Plantilla del mensaje</Label>
                  <Textarea
                    id="template"
                    placeholder="Escribe tu mensaje aquí..."
                    value={formData.template || getDefaultTemplate(formData.type, formData.trigger)}
                    onChange={(e) => setFormData({ ...formData, template: e.target.value })}
                    rows={8}
                    required
                  />
                  <div className="text-sm text-medium">
                    Variables disponibles: {{customer_name}}, {{cart_items}}, {{cart_total}}, {{checkout_url}}, {{shop_name}}, {{discount_code}}, {{discount_value}}, {{discount_hours}}
                  </div>
                </div>

                <div className="flex items-center space-x-4">
                  <Button 
                    type="submit" 
                    disabled={createCampaignMutation.isPending}
                  >
                    {createCampaignMutation.isPending ? "Creando..." : "Crear Campaña"}
                  </Button>
                  <Button 
                    type="button" 
                    variant="outline"
                    onClick={() => setShowCreateForm(false)}
                  >
                    Cancelar
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle>Mis Campañas</CardTitle>
            <CardDescription>
              Gestiona todas tus campañas de recuperación de carritos
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="text-center py-8">Cargando campañas...</div>
            ) : campaigns.length === 0 ? (
              <div className="text-center py-8">
                <p className="text-medium mb-4">No tienes campañas creadas</p>
                <Button onClick={() => setShowCreateForm(true)}>
                  Crear tu primera campaña
                </Button>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Campaña</TableHead>
                    <TableHead>Tipo</TableHead>
                    <TableHead>Trigger</TableHead>
                    <TableHead>Descuento</TableHead>
                    <TableHead>Estado</TableHead>
                    <TableHead>Acciones</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {campaigns.map((campaign) => (
                    <TableRow key={campaign.id}>
                      <TableCell>
                        <div className="font-medium">{campaign.name}</div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center space-x-2">
                          {getTypeIcon(campaign.type)}
                          <span className="capitalize">{campaign.type}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center space-x-2">
                          <Clock size={16} className="text-medium" />
                          <span>{getTriggerText(campaign.trigger)}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        {campaign.discountEnabled ? (
                          <Badge className="bg-green-100 text-green-800">
                            {campaign.discountValue}{campaign.discountType === "percentage" ? "%" : "$"} OFF
                          </Badge>
                        ) : (
                          <span className="text-medium">Sin descuento</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge className={campaign.isActive ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-800"}>
                          {campaign.isActive ? "Activa" : "Inactiva"}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center space-x-2">
                          <Button variant="ghost" size="sm">
                            <Edit size={16} />
                          </Button>
                          <Button variant="ghost" size="sm">
                            <Trash2 size={16} />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        {/* Test Email Section */}
        <Card className="mt-8">
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <TestTube size={20} />
              <span>Probar Sistema de Emails</span>
            </CardTitle>
            <CardDescription>
              Envía emails de prueba para verificar que todo funcione correctamente
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between mb-6">
              <div>
                <p className="text-sm text-medium">
                  Prueba tu configuración de emails enviando ejemplos a tu correo
                </p>
              </div>
              <Button onClick={() => setShowTestForm(true)} variant="outline" className="flex items-center space-x-2">
                <Send size={16} />
                <span>Probar Email</span>
              </Button>
            </div>

            {showTestForm && (
              <div className="border border-gray-200 rounded-lg p-6 bg-gray-50">
                <form onSubmit={handleTestSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="test-email">Email de prueba</Label>
                      <Input
                        id="test-email"
                        type="email"
                        placeholder="tu@email.com"
                        value={testData.email}
                        onChange={(e) => setTestData({ ...testData, email: e.target.value })}
                        required
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="test-type">Tipo de email</Label>
                      <Select value={testData.testType} onValueChange={(value) => setTestData({ ...testData, testType: value })}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="welcome">🎉 Bienvenida (inmediato)</SelectItem>
                          <SelectItem value="reminder">💭 Recordatorio (1 día)</SelectItem>
                          <SelectItem value="urgent">🚨 Urgente (último día)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                    <div className="flex items-start space-x-2">
                      <TestTube size={16} className="text-yellow-600 mt-1" />
                      <div className="text-sm text-yellow-800">
                        <p className="font-medium mb-1">Email de prueba incluye:</p>
                        <ul className="list-disc list-inside space-y-1">
                          <li>Productos de ejemplo en el carrito ($99.99 total)</li>
                          <li>Código de descuento automático (10% OFF)</li>
                          <li>Plantilla profesional con tu branding</li>
                          <li>Enlaces de compra funcionales</li>
                        </ul>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center space-x-4">
                    <Button 
                      type="submit" 
                      disabled={testCampaignMutation.isPending}
                      className="flex items-center space-x-2"
                    >
                      <Send size={16} />
                      <span>{testCampaignMutation.isPending ? "Enviando..." : "Enviar Email de Prueba"}</span>
                    </Button>
                    <Button 
                      type="button" 
                      variant="outline"
                      onClick={() => setShowTestForm(false)}
                    >
                      Cancelar
                    </Button>
                  </div>
                </form>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}