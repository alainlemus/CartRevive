import { sql } from "drizzle-orm";
import { pgTable, text, varchar, timestamp, decimal, integer, boolean, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import { relations } from "drizzle-orm";

export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  email: text("email").notNull().unique(),
  password: text("password").notNull(),
  stripeCustomerId: text("stripe_customer_id"),
  stripeSubscriptionId: text("stripe_subscription_id"),
  subscriptionStatus: text("subscription_status").default("inactive"),
  createdAt: timestamp("created_at").default(sql`now()`).notNull(),
});

export const shopifyStores = pgTable("shopify_stores", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  shopDomain: text("shop_domain").notNull(),
  accessToken: text("access_token").notNull(),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").default(sql`now()`).notNull(),
});

export const abandonedCarts = pgTable("abandoned_carts", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  storeId: varchar("store_id").notNull().references(() => shopifyStores.id, { onDelete: "cascade" }),
  shopifyCartId: text("shopify_cart_id").notNull(),
  customerEmail: text("customer_email").notNull(),
  customerName: text("customer_name"),
  cartValue: decimal("cart_value", { precision: 10, scale: 2 }).notNull(),
  itemCount: integer("item_count").notNull(),
  items: jsonb("items").notNull(),
  abandonedAt: timestamp("abandoned_at").notNull(),
  status: text("status").default("not_contacted").notNull(), // not_contacted, email_sent, recovered
  emailsSent: integer("emails_sent").default(0),
  lastEmailSent: timestamp("last_email_sent"),
  recoveredAt: timestamp("recovered_at"),
  createdAt: timestamp("created_at").default(sql`now()`).notNull(),
});

export const recoveryEmails = pgTable("recovery_emails", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  cartId: varchar("cart_id").notNull().references(() => abandonedCarts.id, { onDelete: "cascade" }),
  subject: text("subject").notNull(),
  sentAt: timestamp("sent_at").default(sql`now()`).notNull(),
  opened: boolean("opened").default(false),
  clicked: boolean("clicked").default(false),
  openedAt: timestamp("opened_at"),
  clickedAt: timestamp("clicked_at"),
});

// Relations
export const usersRelations = relations(users, ({ many }) => ({
  stores: many(shopifyStores),
}));

export const shopifyStoresRelations = relations(shopifyStores, ({ one, many }) => ({
  user: one(users, {
    fields: [shopifyStores.userId],
    references: [users.id],
  }),
  abandonedCarts: many(abandonedCarts),
}));

export const abandonedCartsRelations = relations(abandonedCarts, ({ one, many }) => ({
  store: one(shopifyStores, {
    fields: [abandonedCarts.storeId],
    references: [shopifyStores.id],
  }),
  recoveryEmails: many(recoveryEmails),
}));

export const recoveryEmailsRelations = relations(recoveryEmails, ({ one }) => ({
  cart: one(abandonedCarts, {
    fields: [recoveryEmails.cartId],
    references: [abandonedCarts.id],
  }),
}));

// Insert schemas
export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
  stripeCustomerId: true,
  stripeSubscriptionId: true,
  subscriptionStatus: true,
});

export const insertShopifyStoreSchema = createInsertSchema(shopifyStores).omit({
  id: true,
  createdAt: true,
});

export const insertAbandonedCartSchema = createInsertSchema(abandonedCarts).omit({
  id: true,
  createdAt: true,
  emailsSent: true,
  lastEmailSent: true,
  recoveredAt: true,
});

export const insertRecoveryEmailSchema = createInsertSchema(recoveryEmails).omit({
  id: true,
  sentAt: true,
  opened: true,
  clicked: true,
  openedAt: true,
  clickedAt: true,
});

// Types
export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;
export type InsertShopifyStore = z.infer<typeof insertShopifyStoreSchema>;
export type ShopifyStore = typeof shopifyStores.$inferSelect;
export type InsertAbandonedCart = z.infer<typeof insertAbandonedCartSchema>;
export type AbandonedCart = typeof abandonedCarts.$inferSelect;
export type InsertRecoveryEmail = z.infer<typeof insertRecoveryEmailSchema>;
export type RecoveryEmail = typeof recoveryEmails.$inferSelect;
