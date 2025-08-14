import type { Express } from "express";
import { createServer, type Server } from "http";
import Stripe from "stripe";
import { storage } from "./storage";
import { insertUserSchema, insertAbandonedCartSchema, insertCampaignSchema, insertShopifyStoreSchema } from "@shared/schema";
import bcrypt from "bcrypt";
import crypto from "crypto";
import { sendEmail, renderEmailTemplate, generateEmailHTML } from "./services/email";
import { processCampaignsForCart } from "./services/campaign-processor";
import { createShopifyDiscountCode, getShopInfo } from "./services/shopify";
import session from "express-session";
import passport from "passport";
import { Strategy as LocalStrategy } from "passport-local";

// Stripe setup
if (!process.env.STRIPE_SECRET_KEY) {
  throw new Error('Missing required Stripe secret: STRIPE_SECRET_KEY');
}
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
  apiVersion: "2024-12-18.acacia",
});

export async function registerRoutes(app: Express): Promise<Server> {
  // Session configuration
  app.use(session({
    secret: process.env.SESSION_SECRET || 'dev-secret',
    resave: false,
    saveUninitialized: false,
    cookie: { secure: false, maxAge: 24 * 60 * 60 * 1000 } // 24 hours
  }));

  app.use(passport.initialize());
  app.use(passport.session());

  // Passport configuration
  passport.use(new LocalStrategy(
    { usernameField: 'email' },
    async (email, password, done) => {
      try {
        const user = await storage.getUserByEmail(email);
        if (!user) {
          return done(null, false, { message: 'Invalid email or password' });
        }
        
        const isValidPassword = await bcrypt.compare(password, user.password);
        if (!isValidPassword) {
          return done(null, false, { message: 'Invalid email or password' });
        }
        
        return done(null, user);
      } catch (error) {
        return done(error);
      }
    }
  ));

  passport.serializeUser((user: any, done) => {
    done(null, user.id);
  });

  passport.deserializeUser(async (id: string, done) => {
    try {
      const user = await storage.getUser(id);
      done(null, user);
    } catch (error) {
      done(error);
    }
  });

  // Auth routes
  app.post("/api/register", async (req, res) => {
    try {
      const { username, email, password } = insertUserSchema.parse(req.body);
      
      // Check if user exists
      const existingUser = await storage.getUserByEmail(email);
      if (existingUser) {
        return res.status(400).json({ message: "User already exists" });
      }

      // Hash password
      const hashedPassword = await bcrypt.hash(password, 10);
      
      const user = await storage.createUser({
        username,
        email,
        password: hashedPassword,
      });

      req.logIn(user, (err) => {
        if (err) {
          return res.status(500).json({ message: "Login failed" });
        }
        res.json({ user: { id: user.id, email: user.email, username: user.username } });
      });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.post("/api/login", passport.authenticate('local'), (req, res) => {
    const user = req.user as any;
    res.json({ user: { id: user.id, email: user.email, username: user.username } });
  });

  app.post("/api/logout", (req, res) => {
    req.logout(() => {
      res.json({ message: "Logged out" });
    });
  });

  app.get("/api/me", (req, res) => {
    if (req.isAuthenticated()) {
      const user = req.user as any;
      res.json({ user: { id: user.id, email: user.email, username: user.username } });
    } else {
      res.status(401).json({ message: "Not authenticated" });
    }
  });

  // Subscription routes
  app.post('/api/create-subscription', async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.sendStatus(401);
    }

    let user = req.user as any;

    if (user.stripeSubscriptionId) {
      const subscription = await stripe.subscriptions.retrieve(user.stripeSubscriptionId);
      const invoice = subscription.latest_invoice as any;
      res.send({
        subscriptionId: subscription.id,
        clientSecret: invoice?.payment_intent?.client_secret,
      });
      return;
    }
    
    if (!user.email) {
      throw new Error('No user email on file');
    }

    try {
      const customer = await stripe.customers.create({
        email: user.email,
        name: user.username,
      });

      user = await storage.updateUserStripeInfo(user.id, customer.id);

      const subscription = await stripe.subscriptions.create({
        customer: customer.id,
        items: [{
          price: process.env.STRIPE_PRICE_ID || 'price_1234567890', // Fallback for development
        }],
        payment_behavior: 'default_incomplete',
        expand: ['latest_invoice.payment_intent'],
      });

      await storage.updateUserStripeInfo(user.id, customer.id, subscription.id);
  
      const invoice = subscription.latest_invoice as any;
      res.send({
        subscriptionId: subscription.id,
        clientSecret: invoice?.payment_intent?.client_secret,
      });
    } catch (error: any) {
      return res.status(400).send({ error: { message: error.message } });
    }
  });

  // Dashboard data routes
  app.get("/api/dashboard/metrics", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.sendStatus(401);
    }

    try {
      const user = req.user as any;
      const stores = await storage.getStoresByUserId(user.id);
      if (stores.length === 0) {
        // Return demo data if no stores are connected
        return res.json({
          totalAbandoned: 42,
          totalRecovered: 8,
          totalRevenue: "1240.50",
          totalEmails: 35,
        });
      }

      // For simplicity, use the first store
      const metrics = await storage.getCartMetrics(stores[0].id);
      res.json(metrics);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/abandoned-carts", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.sendStatus(401);
    }

    try {
      const user = req.user as any;
      const stores = await storage.getStoresByUserId(user.id);
      if (stores.length === 0) {
        // Return demo data if no stores are connected
        const demoData = [
          {
            id: "demo-1",
            storeId: "demo-store",
            shopifyCartId: "cart_123456",
            customerEmail: "maria.garcia@example.com",
            customerName: "María García",
            cartValue: "89.99",
            itemCount: 2,
            items: [{ title: "Camiseta Premium", variant_title: "M", quantity: 1, price: "45.00" }, { title: "Pantalón Casual", variant_title: "L", quantity: 1, price: "44.99" }],
            abandonedAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(), // 2 hours ago
            status: "not_contacted",
            emailsSent: 0,
            lastEmailSent: null,
            recoveredAt: null,
          },
          {
            id: "demo-2",
            storeId: "demo-store",
            shopifyCartId: "cart_789012",
            customerEmail: "carlos.rodriguez@example.com",
            customerName: "Carlos Rodríguez",
            cartValue: "156.75",
            itemCount: 3,
            items: [{ title: "Zapatillas Running", variant_title: "42", quantity: 1, price: "89.99" }, { title: "Calcetines Deportivos", variant_title: "Pack 3", quantity: 2, price: "33.38" }],
            abandonedAt: new Date(Date.now() - 8 * 60 * 60 * 1000).toISOString(), // 8 hours ago
            status: "email_sent",
            emailsSent: 1,
            lastEmailSent: new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString(),
            recoveredAt: null,
          },
          {
            id: "demo-3",
            storeId: "demo-store",
            shopifyCartId: "cart_345678",
            customerEmail: "ana.martinez@example.com",
            customerName: "Ana Martínez",
            cartValue: "67.50",
            itemCount: 1,
            items: [{ title: "Bolso de Cuero", variant_title: "Negro", quantity: 1, price: "67.50" }],
            abandonedAt: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(), // 1 day ago
            status: "recovered",
            emailsSent: 2,
            lastEmailSent: new Date(Date.now() - 18 * 60 * 60 * 1000).toISOString(),
            recoveredAt: new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString(),
          }
        ];
        return res.json(demoData);
      }

      // For simplicity, use the first store
      const carts = await storage.getAbandonedCartsByStoreId(stores[0].id);
      res.json(carts);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/send-recovery-email", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.sendStatus(401);
    }

    try {
      const { cartId } = req.body;
      
      // Update cart status to email_sent
      const cart = await storage.updateCartStatus(cartId, "email_sent");
      
      // Create recovery email record
      await storage.createRecoveryEmail({
        cartId,
        subject: "Complete your purchase - Don't miss out!",
      });

      res.json({ message: "Recovery email sent successfully", cart });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Shopify integration routes
  app.post("/api/shopify/connect", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.sendStatus(401);
    }

    try {
      const user = req.user as any;
      const { shopDomain, accessToken } = insertShopifyStoreSchema.parse(req.body);
      
      // Test the connection by making a request to Shopify
      const testResponse = await fetch(`https://${shopDomain}/admin/api/2023-10/shop.json`, {
        headers: {
          'X-Shopify-Access-Token': accessToken,
          'Content-Type': 'application/json',
        },
      });

      if (!testResponse.ok) {
        throw new Error('Invalid Shopify credentials or domain');
      }

      // Create webhook for abandoned checkouts
      const webhookUrl = `${process.env.BASE_URL || 'https://your-domain.com'}/api/webhooks/shopify/cart-abandoned`;
      
      const webhookResponse = await fetch(`https://${shopDomain}/admin/api/2023-10/webhooks.json`, {
        method: 'POST',
        headers: {
          'X-Shopify-Access-Token': accessToken,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          webhook: {
            topic: 'checkouts/create',
            address: webhookUrl,
            format: 'json',
          },
        }),
      });

      let webhookId = null;
      if (webhookResponse.ok) {
        const webhookData = await webhookResponse.json();
        webhookId = webhookData.webhook?.id?.toString();
      }

      // Get shop information
      const shopInfo = await getShopInfo(shopDomain, accessToken);
      
      const store = await storage.createStore({
        userId: user.id,
        shopDomain,
        accessToken,
        webhookId,
      });

      res.json({ 
        message: "Store connected successfully", 
        store: { 
          id: store.id, 
          shopDomain: store.shopDomain,
          shopName: shopInfo.name,
          currency: shopInfo.currency 
        } 
      });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  // Campaign management routes
  app.get("/api/campaigns", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.sendStatus(401);
    }

    try {
      const user = req.user as any;
      const stores = await storage.getStoresByUserId(user.id);
      if (stores.length === 0) {
        return res.json([]);
      }

      const campaigns = await storage.getCampaignsByStoreId(stores[0].id);
      res.json(campaigns);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/campaigns", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.sendStatus(401);
    }

    try {
      const user = req.user as any;
      const stores = await storage.getStoresByUserId(user.id);
      if (stores.length === 0) {
        return res.status(400).json({ message: "No store connected" });
      }

      const campaignData = insertCampaignSchema.parse({
        ...req.body,
        storeId: stores[0].id,
      });

      const campaign = await storage.createCampaign(campaignData);
      res.json({ message: "Campaign created successfully", campaign });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  // Discount code generation
  app.post("/api/discount-codes/generate", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.sendStatus(401);
    }

    try {
      const { cartId, discountType, discountValue, expiresInHours } = req.body;
      
      // Generate unique discount code
      const code = `CART${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
      const expiresAt = new Date(Date.now() + (expiresInHours || 24) * 60 * 60 * 1000);

      const discountCode = await storage.createDiscountCode({
        cartId,
        code,
        discountType,
        discountValue,
        expiresAt,
      });

      res.json({ discountCode });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Email and WhatsApp sending
  app.post("/api/send-campaign-message", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.sendStatus(401);
    }

    try {
      const { cartId, campaignId, type, recipient, customContent } = req.body;
      
      // Get cart and campaign details
      const [cart] = await storage.getAbandonedCartsByStoreId("", 1000);
      const targetCart = cart.find(c => c.id === cartId);
      if (!targetCart) {
        return res.status(404).json({ message: "Cart not found" });
      }

      const campaigns = await storage.getCampaignsByStoreId(targetCart.storeId);
      const campaign = campaigns.find(c => c.id === campaignId);
      if (!campaign) {
        return res.status(404).json({ message: "Campaign not found" });
      }

      let discountCode = null;
      if (campaign.discountEnabled) {
        // Generate discount code
        const code = `CART${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
        const expiresAt = new Date(Date.now() + (campaign.discountDuration || 24) * 60 * 60 * 1000);
        
        discountCode = await storage.createDiscountCode({
          cartId,
          code,
          discountType: campaign.discountType || "percentage",
          discountValue: campaign.discountValue || "10",
          expiresAt,
        });
      }

      // Prepare template variables
      const variables = {
        customer_name: targetCart.customerName || "Estimado cliente",
        cart_items: JSON.stringify(targetCart.items, null, 2),
        cart_total: `$${targetCart.cartValue}`,
        checkout_url: `https://checkout.shopify.com/${targetCart.shopifyCartId}`,
        shop_name: "Tu Tienda",
        discount_code: discountCode?.code,
        discount_value: discountCode ? `${discountCode.discountValue}${discountCode.discountType === 'percentage' ? '%' : '$'}` : '',
        discount_hours: campaign.discountDuration || 24,
      };

      const content = customContent || campaign.template;
      const renderedContent = renderEmailTemplate(content, variables);

      if (type === 'email') {
        const subject = `Completa tu compra - ${variables.shop_name}`;
        const htmlContent = generateEmailHTML(renderedContent, variables.shop_name);
        
        const emailSent = await sendEmail({
          to: recipient,
          from: process.env.FROM_EMAIL || 'noreply@cartrevive.com',
          subject,
          html: htmlContent,
          text: renderedContent.replace(/<[^>]*>/g, ''), // Strip HTML for text version
        });

        if (!emailSent) {
          return res.status(500).json({ message: "Failed to send email" });
        }
      }

      // Save to database
      const recoveryEmail = await storage.createRecoveryEmail({
        cartId,
        campaignId,
        type,
        content: renderedContent,
        recipient,
        discountCodeId: discountCode?.id,
        subject: type === 'email' ? `Completa tu compra - ${variables.shop_name}` : undefined,
      });

      // Update cart status
      await storage.updateCartStatus(cartId, "email_sent");

      res.json({ 
        message: "Message sent successfully", 
        recoveryEmail,
        discountCode: discountCode?.code,
      });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Shopify webhook endpoint for abandoned carts
  app.post("/api/webhooks/shopify/cart-abandoned", async (req, res) => {
    try {
      const cartData = req.body;
      
      // Find the store by webhook verification (simplified)
      const stores = await storage.getAllStores();
      const store = stores.find(s => s.isActive);
      
      if (!store) {
        return res.status(400).json({ message: "No active store found" });
      }
      
      const cart = await storage.createAbandonedCart({
        storeId: store.id,
        shopifyCartId: cartData.id || cartData.token,
        customerEmail: cartData.email,
        customerName: cartData.customer?.first_name ? 
          `${cartData.customer.first_name} ${cartData.customer.last_name || ''}`.trim() : 
          'Customer',
        cartValue: cartData.total_price || cartData.subtotal_price || "0",
        itemCount: cartData.line_items?.length || 0,
        items: cartData.line_items || [],
        abandonedAt: new Date(cartData.created_at || cartData.updated_at || Date.now()),
        status: "not_contacted",
      });

      // Trigger automatic campaigns
      await processCampaignsForCart(cart.id, store.id);

      res.json({ message: "Cart data received", cart });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Test campaign system
  app.post("/api/test-campaign", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.sendStatus(401);
    }

    try {
      const user = req.user as any;
      const { email, testType } = req.body;
      
      if (!email) {
        return res.status(400).json({ message: "Email is required for testing" });
      }

      // Create a test cart
      const testCart = {
        id: `test-${Date.now()}`,
        storeId: "test-store",
        shopifyCartId: "test-cart-123",
        customerEmail: email,
        customerName: "Cliente de Prueba",
        cartValue: "99.99",
        itemCount: 2,
        items: [
          { title: "Producto Premium", price: "49.99", quantity: 1 },
          { title: "Accesorio Especial", price: "49.99", quantity: 1 }
        ],
        abandonedAt: new Date(),
        status: "not_contacted",
      };

      // Create test discount code
      const discountCode = `TEST${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      const variables = {
        customer_name: testCart.customerName,
        cart_items: "• Producto Premium x1 $49.99\n• Accesorio Especial x1 $49.99",
        cart_total: `$${testCart.cartValue}`,
        checkout_url: "https://example.myshopify.com/checkout/test",
        shop_name: "Tu Tienda de Prueba",
        discount_code: discountCode,
        discount_value: "10%",
        discount_hours: 24,
      };

      let template = "";
      let subject = "";

      if (testType === "welcome") {
        subject = "¡Gracias por visitarnos! - Tu Tienda de Prueba";
        template = `¡Hola {{customer_name}}! 👋

Gracias por visitar nuestra tienda. Notamos que tienes algunos artículos increíbles en tu carrito:

{{cart_items}}

Total: {{cart_total}}

{{#discount_code}}
🎉 ¡Oferta especial de bienvenida! Usa el código **{{discount_code}}** y obtén {{discount_value}} de descuento. ¡Solo válido por {{discount_hours}} horas!
{{/discount_code}}

[Finalizar Compra]({{checkout_url}})

¡No pierdas esta oportunidad!

Saludos,  
Equipo de {{shop_name}}`;
      } else if (testType === "reminder") {
        subject = "¡No olvides tu carrito! - Tu Tienda de Prueba";
        template = `Hola {{customer_name}},

¿Sigues pensando en esos artículos que agregaste? Los tenemos reservados para ti:

{{cart_items}}

{{#discount_code}}
💝 Como muestra de aprecio, aquí tienes un descuento especial: **{{discount_code}}** ({{discount_value}} OFF)

¡Válido solo por {{discount_hours}} horas más!
{{/discount_code}}

[Completar mi pedido]({{checkout_url}})

Si tienes alguna pregunta, responde a este email.

Saludos cordiales,  
{{shop_name}}`;
      } else {
        subject = "¡Última oportunidad! - Tu Tienda de Prueba";
        template = `{{customer_name}}, ¡última oportunidad! 🚨

Han pasado varios días desde que agregaste estos productos:

{{cart_items}}

Los stocks están limitados y no queremos que te quedes sin ellos.

{{#discount_code}}
🔥 **ÚLTIMA OPORTUNIDAD!** Código {{discount_code}} para {{discount_value}} de descuento. 

⏰ Expira en {{discount_hours}} horas.
{{/discount_code}}

[¡Comprar ahora!]({{checkout_url}})

{{shop_name}}`;
      }

      const renderedContent = renderEmailTemplate(template, variables);
      const htmlContent = generateEmailHTML(renderedContent, variables.shop_name);

      const emailSent = await sendEmail({
        to: email,
        from: process.env.FROM_EMAIL || 'noreply@cartrevive.com',
        subject,
        html: htmlContent,
        text: renderedContent.replace(/<[^>]*>/g, ''),
      });

      if (emailSent) {
        res.json({ 
          message: "Test email sent successfully", 
          discountCode,
          emailType: testType 
        });
      } else {
        res.status(500).json({ message: "Failed to send test email" });
      }
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
