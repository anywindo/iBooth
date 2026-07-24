import "@supabase/functions-js/edge-runtime.d.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.3'

// List of common social media bot identifiers
const botUserAgents = [
  'Twitterbot',
  'facebookexternalhit',
  'LinkedInBot',
  'Embedly',
  'WhatsApp',
  'Viber',
  'Discordbot',
  'TelegramBot',
  'SkypeUriPreview',
  'Slackbot',
  'vkShare',
  'W3C_Validator'
];

Deno.serve(async (req) => {
  const url = new URL(req.url);
  const templateId = url.searchParams.get('t');

  const isLocal = url.searchParams.get('local') === '1';
  let appUrl = 'https://ibooth.arwndoprtma.space';
  
  if (isLocal) {
    const forwardedHost = req.headers.get('x-forwarded-host');
    const forwardedProto = req.headers.get('x-forwarded-proto') || 'http';
    appUrl = forwardedHost ? `${forwardedProto}://${forwardedHost}` : 'https://ibooth.arwndoprtma.space.test';
  }

  if (!templateId) {
    return Response.redirect(`${appUrl}/catalog`, 302);
  }

  const userAgent = req.headers.get('user-agent') || '';
  const isBot = botUserAgents.some(bot => userAgent.toLowerCase().includes(bot.toLowerCase()));

  if (!isBot) {
    // If it's a real user (browser), redirect them to the frontend
    return Response.redirect(`${appUrl}/catalog?t=${templateId}`, 302);
  }

  // It's a bot! We need to fetch the template data to return Open Graph tags.
  // Using SERVICE_ROLE_KEY ensures we can read the template even if Row Level Security blocks anonymous reads.
  const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
  const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
  
  const supabase = createClient(supabaseUrl, supabaseServiceKey);

  const { data: template, error } = await supabase
    .from('templates')
    .select('name, description, frame_image_url')
    .eq('id', templateId)
    .single();

  if (error || !template) {
    return Response.redirect(`${appUrl}/catalog`, 302);
  }

  const title = template.name ? `${template.name} - iBooth Template` : 'iBooth Template';
  const description = template.description || 'Check out this awesome photo booth template on iBooth!';
  const imageUrl = template.frame_image_url || `${appUrl}/og-image.jpg`;

  // Return the raw HTML with Open Graph tags
  const html = `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>${title}</title>
      
      <!-- Open Graph / Facebook -->
      <meta property="og:type" content="website">
      <meta property="og:url" content="${url.href}">
      <meta property="og:title" content="${title}">
      <meta property="og:description" content="${description}">
      <meta property="og:image" content="${imageUrl}">
      
      <!-- Twitter -->
      <meta name="twitter:card" content="summary_large_image">
      <meta name="twitter:url" content="${url.href}">
      <meta name="twitter:title" content="${title}">
      <meta name="twitter:description" content="${description}">
      <meta name="twitter:image" content="${imageUrl}">
    </head>
    <body>
      <p>Redirecting to <a href="${appUrl}/catalog?t=${templateId}">${title}</a>...</p>
    </body>
    </html>
  `;

  return new Response(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
    },
  });
});
