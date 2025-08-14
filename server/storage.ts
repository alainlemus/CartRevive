import { users, shopifyStores, abandonedCarts, recoveryEmails, campaigns, discountCodes, type User, type InsertUser, type ShopifyStore, type InsertShopifyStore, type AbandonedCart, type InsertAbandonedCart, type RecoveryEmail, type InsertRecoveryEmail, type Campaign, type InsertCampaign, type DiscountCode, type InsertDiscountCode } from "@shared/schema";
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

  // Campaign operations
  createCampaign(campaign: InsertCampaign): Promise<Campaign>;
  getCampaignsByStoreId(storeId: string): Promise<Campaign[]>;
  updateCampaign(campaignId: string, updates: Partial<Campaign>): Promise<Campaign>;
  deleteCampaign(campaignId: string): Promise<void>;

  // Discount code operations
  createDiscountCode(code: InsertDiscountCode): Promise<DiscountCode>;
  getDiscountCodesByCartId(cartId: string): Promise<DiscountCode[]>;
  markDiscountCodeAsUsed(codeId: string): Promise<void>;

  // Additional store operations
  getAllStores(): Promise<ShopifyStore[]>;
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

  // Campaign operations
  async createCampaign(campaign: InsertCampaign): Promise<Campaign> {
    const [newCampaign] = await db
      .insert(campaigns)
      .values(campaign)
      .returning();
    return newCampaign;
  }

  async getCampaignsByStoreId(storeId: string): Promise<Campaign[]> {
    return await db
      .select()
      .from(campaigns)
      .where(eq(campaigns.storeId, storeId))
      .orderBy(desc(campaigns.createdAt));
  }

  async updateCampaign(campaignId: string, updates: Partial<Campaign>): Promise<Campaign> {
    const [campaign] = await db
      .update(campaigns)
      .set(updates)
      .where(eq(campaigns.id, campaignId))
      .returning();
    return campaign;
  }

  async deleteCampaign(campaignId: string): Promise<void> {
    await db
      .delete(campaigns)
      .where(eq(campaigns.id, campaignId));
  }

  // Discount code operations
  async createDiscountCode(code: InsertDiscountCode): Promise<DiscountCode> {
    const [newCode] = await db
      .insert(discountCodes)
      .values(code)
      .returning();
    return newCode;
  }

  async getDiscountCodesByCartId(cartId: string): Promise<DiscountCode[]> {
    return await db
      .select()
      .from(discountCodes)
      .where(eq(discountCodes.cartId, cartId))
      .orderBy(desc(discountCodes.createdAt));
  }

  async markDiscountCodeAsUsed(codeId: string): Promise<void> {
    await db
      .update(discountCodes)
      .set({ 
        isUsed: true,
        usedAt: sql`now()`
      })
      .where(eq(discountCodes.id, codeId));
  }

  // Additional store operations
  async getAllStores(): Promise<ShopifyStore[]> {
    return await db
      .select()
      .from(shopifyStores)
      .orderBy(desc(shopifyStores.createdAt));
  }
}

export const storage = new DatabaseStorage();
