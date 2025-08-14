import { storage } from "../storage";
import { sendEmail, renderEmailTemplate, generateEmailHTML } from "./email";
import crypto from "crypto";

export async function processCampaignsForCart(cartId: string, storeId: string) {
  try {
    // Get all active campaigns for this store
    const campaigns = await storage.getCampaignsByStoreId(storeId);
    const activeCampaigns = campaigns.filter(c => c.isActive);

    // Get cart details
    const carts = await storage.getAbandonedCartsByStoreId(storeId, 1000);
    const cart = carts.find(c => c.id === cartId);
    
    if (!cart) {
      console.error("Cart not found:", cartId);
      return;
    }

    // Process immediate campaigns
    for (const campaign of activeCampaigns) {
      if (campaign.trigger === 'immediate') {
        await executeCampaign(campaign, cart);
      } else {
        // Schedule delayed campaigns (this would be done with a queue system in production)
        scheduleDelayedCampaign(campaign, cart);
      }
    }
  } catch (error) {
    console.error("Error processing campaigns for cart:", cartId, error);
  }
}

async function executeCampaign(campaign: any, cart: any) {
  try {
    let discountCode = null;
    
    if (campaign.discountEnabled) {
      // Generate discount code
      const code = `CART${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
      const expiresAt = new Date(Date.now() + (campaign.discountDuration || 24) * 60 * 60 * 1000);
      
      discountCode = await storage.createDiscountCode({
        cartId: cart.id,
        code,
        discountType: campaign.discountType || "percentage",
        discountValue: campaign.discountValue || "10",
        expiresAt,
      });
    }

    // Prepare template variables
    const variables = {
      customer_name: cart.customerName || "Estimado cliente",
      cart_items: formatCartItems(cart.items),
      cart_total: `$${cart.cartValue}`,
      checkout_url: `https://checkout.shopify.com/${cart.shopifyCartId}`,
      shop_name: "Tu Tienda",
      discount_code: discountCode?.code,
      discount_value: discountCode ? `${discountCode.discountValue}${discountCode.discountType === 'percentage' ? '%' : '$'}` : '',
      discount_hours: campaign.discountDuration || 24,
    };

    const renderedContent = renderEmailTemplate(campaign.template, variables);

    if (campaign.type === 'email' && cart.customerEmail) {
      const subject = `Completa tu compra - ${variables.shop_name}`;
      const htmlContent = generateEmailHTML(renderedContent, variables.shop_name);
      
      const emailSent = await sendEmail({
        to: cart.customerEmail,
        from: process.env.FROM_EMAIL || 'noreply@cartrevive.com',
        subject,
        html: htmlContent,
        text: renderedContent.replace(/<[^>]*>/g, ''),
      });

      if (emailSent) {
        // Save to database
        await storage.createRecoveryEmail({
          cartId: cart.id,
          campaignId: campaign.id,
          type: 'email',
          content: renderedContent,
          recipient: cart.customerEmail,
          discountCodeId: discountCode?.id,
          subject,
        });

        // Update cart status
        await storage.updateCartStatus(cart.id, "email_sent");
        
        console.log(`Campaign "${campaign.name}" executed for cart ${cart.id}`);
      }
    }
  } catch (error) {
    console.error("Error executing campaign:", campaign.id, error);
  }
}

function scheduleDelayedCampaign(campaign: any, cart: any) {
  // In production, this would use a queue system like Bull or Agenda
  const delayMap = {
    '1_hour': 60 * 60 * 1000,
    '24_hours': 24 * 60 * 60 * 1000,
    '3_days': 3 * 24 * 60 * 60 * 1000,
  };

  const delay = delayMap[campaign.trigger as keyof typeof delayMap] || 0;
  
  if (delay > 0) {
    setTimeout(async () => {
      await executeCampaign(campaign, cart);
    }, delay);
    
    console.log(`Scheduled campaign "${campaign.name}" for cart ${cart.id} in ${delay}ms`);
  }
}

function formatCartItems(items: any[]): string {
  if (!items || items.length === 0) {
    return "No hay productos en el carrito";
  }

  return items.map(item => {
    const price = item.price ? `$${item.price}` : '';
    const quantity = item.quantity ? ` x ${item.quantity}` : '';
    return `• ${item.title || item.name || 'Producto'}${quantity} ${price}`;
  }).join('\n');
}