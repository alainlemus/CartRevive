import sgMail from '@sendgrid/mail';

if (process.env.SENDGRID_API_KEY) {
  sgMail.setApiKey(process.env.SENDGRID_API_KEY);
}

interface EmailParams {
  to: string;
  from: string;
  subject: string;
  html: string;
  text?: string;
}

export async function sendEmail(params: EmailParams): Promise<boolean> {
  if (!process.env.SENDGRID_API_KEY) {
    console.warn('SendGrid API key not configured, email not sent');
    return false;
  }

  try {
    await sgMail.send(params);
    console.log('Email sent successfully to:', params.to);
    return true;
  } catch (error) {
    console.error('SendGrid email error:', error);
    return false;
  }
}

export function renderEmailTemplate(template: string, variables: Record<string, any>): string {
  let rendered = template;
  
  // Replace variables with handlebars-like syntax
  Object.entries(variables).forEach(([key, value]) => {
    const regex = new RegExp(`{{${key}}}`, 'g');
    rendered = rendered.replace(regex, String(value || ''));
  });

  // Handle conditional blocks like {{#discount_code}}...{{/discount_code}}
  const conditionalRegex = /{{#(\w+)}}(.*?){{\/\1}}/g;
  rendered = rendered.replace(conditionalRegex, (match, condition, content) => {
    return variables[condition] ? content : '';
  });

  // Convert markdown-like formatting to HTML
  rendered = rendered
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>') // Bold
    .replace(/\*(.*?)\*/g, '<em>$1</em>') // Italic
    .replace(/\[(.*?)\]\((.*?)\)/g, '<a href="$2" style="color: #4F46E5; text-decoration: none;">$1</a>') // Links
    .replace(/\n/g, '<br>'); // Line breaks

  return rendered;
}

export function generateEmailHTML(content: string, shopName: string): string {
  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1">
      <title>Complete your purchase - ${shopName}</title>
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f8f9fa; }
        .container { max-width: 600px; margin: 0 auto; background: white; }
        .header { background: linear-gradient(135deg, #4F46E5 0%, #7C3AED 100%); color: white; padding: 2rem; text-align: center; }
        .content { padding: 2rem; }
        .footer { background: #f8f9fa; padding: 1rem 2rem; text-align: center; color: #6b7280; font-size: 0.875rem; }
        .button { display: inline-block; background: #4F46E5; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; margin: 1rem 0; }
        .button:hover { background: #3730A3; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1 style="margin: 0; font-size: 1.5rem;">${shopName}</h1>
          <p style="margin: 0.5rem 0 0 0; opacity: 0.9;">Complete your purchase</p>
        </div>
        <div class="content">
          ${content}
        </div>
        <div class="footer">
          <p>This email was sent by ${shopName}. You received this because you have items in your cart.</p>
          <p>If you no longer wish to receive these emails, you can unsubscribe here.</p>
        </div>
      </div>
    </body>
    </html>
  `;
}