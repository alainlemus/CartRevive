import { users, shopifyStores, abandonedCarts, recoveryEmails, type User, type InsertUser, type ShopifyStore, type InsertShopifyStore, type AbandonedCart, type InsertAbandonedCart, type RecoveryEmail, type InsertRecoveryEmail } from "@shared/schema";
import { db } from "./db";
import { eq, desc, count, sum, and, gte, sql } from "drizzle-orm";

export interface IStorage {
  // User operations
  getUser(id: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUserStripeInfo(userId: string, customerId: string, subscriptionId?: string): Promise<User>;
  updateUserSubscriptionStatus(userId: string, status: string): Promise<User>;

  // Shopify store operations
  getStoresByUserId(userId: string): Promise<ShopifyStore[]>;
  createStore(store: InsertShopifyStore): Promise<ShopifyStore>;
  getStoreByDomain(domain: string): Promise<ShopifyStore | undefined>;

  // Abandoned cart operations
  getAbandonedCartsByStoreId(storeId: string, limit?: number): Promise<AbandonedCart[]>;
  createAbandonedCart(cart: InsertAbandonedCart): Promise<AbandonedCart>;
  updateCartStatus(cartId: string, status: string): Promise<AbandonedCart>;
  markCartRecovered(cartId: string): Promise<AbandonedCart>;
  getCartMetrics(storeId: string, days?: number): Promise<{
    totalAbandoned: number;
    totalRecovered: number;
    totalRevenue: string;
    totalEmails: number;
  }>;

  // Recovery email operations
  createRecoveryEmail(email: InsertRecoveryEmail): Promise<RecoveryEmail>;
  markEmailOpened(emailId: string): Promise<RecoveryEmail>;
  markEmailClicked(emailId: string): Promise<RecoveryEmail>;
}

export class DatabaseStorage implements IStorage {
  // User operations
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user || undefined;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user || undefined;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(insertUser)
      .returning();
    return user;
  }

  async updateUserStripeInfo(userId: string, customerId: string, subscriptionId?: string): Promise<User> {
    const [user] = await db
      .update(users)
      .set({ 
        stripeCustomerId: customerId,
        stripeSubscriptionId: subscriptionId,
        subscriptionStatus: subscriptionId ? "active" : "inactive"
      })
      .where(eq(users.id, userId))
      .returning();
    return user;
  }

  async updateUserSubscriptionStatus(userId: string, status: string): Promise<User> {
    const [user] = await db
      .update(users)
      .set({ subscriptionStatus: status })
      .where(eq(users.id, userId))
      .returning();
    return user;
  }

  // Shopify store operations
  async getStoresByUserId(userId: string): Promise<ShopifyStore[]> {
    return await db.select().from(shopifyStores).where(eq(shopifyStores.userId, userId));
  }

  async createStore(store: InsertShopifyStore): Promise<ShopifyStore> {
    const [newStore] = await db
      .insert(shopifyStores)
      .values(store)
      .returning();
    return newStore;
  }

  async getStoreByDomain(domain: string): Promise<ShopifyStore | undefined> {
    const [store] = await db.select().from(shopifyStores).where(eq(shopifyStores.shopDomain, domain));
    return store || undefined;
  }

  // Abandoned cart operations
  async getAbandonedCartsByStoreId(storeId: string, limit = 50): Promise<AbandonedCart[]> {
    return await db
      .select()
      .from(abandonedCarts)
      .where(eq(abandonedCarts.storeId, storeId))
      .orderBy(desc(abandonedCarts.abandonedAt))
      .limit(limit);
  }

  async createAbandonedCart(cart: InsertAbandonedCart): Promise<AbandonedCart> {
    const [newCart] = await db
      .insert(abandonedCarts)
      .values(cart)
      .returning();
    return newCart;
  }

  async updateCartStatus(cartId: string, status: string): Promise<AbandonedCart> {
    const [cart] = await db
      .update(abandonedCarts)
      .set({ status })
      .where(eq(abandonedCarts.id, cartId))
      .returning();
    return cart;
  }

  async markCartRecovered(cartId: string): Promise<AbandonedCart> {
    const [cart] = await db
      .update(abandonedCarts)
      .set({ 
        status: "recovered",
        recoveredAt: sql`now()`
      })
      .where(eq(abandonedCarts.id, cartId))
      .returning();
    return cart;
  }

  async getCartMetrics(storeId: string, days = 30): Promise<{
    totalAbandoned: number;
    totalRecovered: number;
    totalRevenue: string;
    totalEmails: number;
  }> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - days);

    const [metrics] = await db
      .select({
        totalAbandoned: count(),
        totalRecovered: count(sql`CASE WHEN ${abandonedCarts.status} = 'recovered' THEN 1 END`),
        totalRevenue: sum(sql`CASE WHEN ${abandonedCarts.status} = 'recovered' THEN ${abandonedCarts.cartValue} ELSE 0 END`),
        totalEmails: sum(abandonedCarts.emailsSent),
      })
      .from(abandonedCarts)
      .where(
        and(
          eq(abandonedCarts.storeId, storeId),
          gte(abandonedCarts.createdAt, cutoffDate)
        )
      );

    return {
      totalAbandoned: metrics.totalAbandoned || 0,
      totalRecovered: metrics.totalRecovered || 0,
      totalRevenue: metrics.totalRevenue?.toString() || "0",
      totalEmails: Number(metrics.totalEmails) || 0,
    };
  }

  // Recovery email operations
  async createRecoveryEmail(email: InsertRecoveryEmail): Promise<RecoveryEmail> {
    const [newEmail] = await db
      .insert(recoveryEmails)
      .values(email)
      .returning();
    return newEmail;
  }

  async markEmailOpened(emailId: string): Promise<RecoveryEmail> {
    const [email] = await db
      .update(recoveryEmails)
      .set({ 
        opened: true,
        openedAt: sql`now()`
      })
      .where(eq(recoveryEmails.id, emailId))
      .returning();
    return email;
  }

  async markEmailClicked(emailId: string): Promise<RecoveryEmail> {
    const [email] = await db
      .update(recoveryEmails)
      .set({ 
        clicked: true,
        clickedAt: sql`now()`
      })
      .where(eq(recoveryEmails.id, emailId))
      .returning();
    return email;
  }
}

export const storage = new DatabaseStorage();
