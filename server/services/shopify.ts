interface ShopifyDiscountCode {
  code: string;
  discountType: 'percentage' | 'fixed_amount';
  value: string;
  usageLimit?: number;
  startsAt?: string;
  endsAt?: string;
}

export async function createShopifyDiscountCode(
  shopDomain: string,
  accessToken: string,
  discountData: ShopifyDiscountCode
): Promise<any> {
  const discountCodeData = {
    discount_code: {
      code: discountData.code,
      discount_type: discountData.discountType,
      value: discountData.value,
      usage_limit: discountData.usageLimit || 1,
      starts_at: discountData.startsAt,
      ends_at: discountData.endsAt,
    }
  };

  try {
    const response = await fetch(`https://${shopDomain}/admin/api/2023-10/discount_codes.json`, {
      method: 'POST',
      headers: {
        'X-Shopify-Access-Token': accessToken,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(discountCodeData),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Shopify API error: ${response.status} ${errorText}`);
    }

    return await response.json();
  } catch (error) {
    console.error('Error creating Shopify discount code:', error);
    throw error;
  }
}

export async function testShopifyConnection(shopDomain: string, accessToken: string): Promise<boolean> {
  try {
    const response = await fetch(`https://${shopDomain}/admin/api/2023-10/shop.json`, {
      headers: {
        'X-Shopify-Access-Token': accessToken,
        'Content-Type': 'application/json',
      },
    });

    return response.ok;
  } catch (error) {
    console.error('Error testing Shopify connection:', error);
    return false;
  }
}

export async function getShopInfo(shopDomain: string, accessToken: string): Promise<any> {
  try {
    const response = await fetch(`https://${shopDomain}/admin/api/2023-10/shop.json`, {
      headers: {
        'X-Shopify-Access-Token': accessToken,
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch shop info: ${response.status}`);
    }

    const data = await response.json();
    return data.shop;
  } catch (error) {
    console.error('Error getting shop info:', error);
    throw error;
  }
}