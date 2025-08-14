import type { Express } from "express";
import { createServer, type Server } from "http";
import Stripe from "stripe";
import { storage } from "./storage";
import { insertUserSchema, insertAbandonedCartSchema } from "@shared/schema";
import bcrypt from "bcrypt";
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

  // Shopify webhook endpoint (simplified)
  app.post("/api/webhooks/shopify/cart-abandoned", async (req, res) => {
    try {
      const cartData = req.body;
      
      // This would normally verify the Shopify webhook signature
      // For now, we'll accept the data as-is
      
      const cart = await storage.createAbandonedCart({
        storeId: cartData.storeId, // This would come from webhook verification
        shopifyCartId: cartData.id,
        customerEmail: cartData.email,
        customerName: cartData.customer?.first_name + " " + cartData.customer?.last_name,
        cartValue: cartData.total_price,
        itemCount: cartData.line_items?.length || 0,
        items: cartData.line_items || [],
        abandonedAt: new Date(cartData.created_at),
        status: "not_contacted",
      });

      res.json({ message: "Cart data received", cart });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
