// Digital Guts — existing catalog + test-only shipping/payment integration.
const ORIGINS = ["https://digitalguts.org", "https://www.digitalguts.org"];
const FEE_RATE = 0.054; // conservative US standard card fee assumption
const FIXED_FEE = 30; // cents per order
const MIN_MARGIN = 200; // cents per item, estimated

class CheckoutError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}
// Printful may return decimal strings (including trailing zeros), or numbers.
// Work in integer cents; never accept missing, negative, or nonnumeric amounts.
function cents(value, label, roundUp = false) {
  const fail = () => new CheckoutError("Printful did not return a valid USD " + label + ". Please try again or contact the store.", 502);
  if (typeof value !== "number" && typeof value !== "string") throw fail();
  const raw = String(value).trim();
  const match = /^(\d{1,9})(?:\.(\d{1,30}))?$/.exec(raw);
  if (!match || !Number.isFinite(Number(raw))) throw fail();
  // A tiny remainder from a JSON number's floating-point representation is
  // normalized; decimal strings retain their exact precision.
  const normalized = typeof value === "number" && Math.abs(value * 100 - Math.round(value * 100)) < 1e-7
    ? value.toFixed(2) : raw;
  const parts = normalized.split(".");
  const fraction = parts[1] || "";
  let amount = BigInt(parts[0]) * 100n + BigInt((fraction + "00").slice(0, 2));
  const remainder = fraction.slice(2);
  if (roundUp ? /[1-9]/.test(remainder) : /^[5-9]/.test(remainder)) amount += 1n;
  if (amount < 0n || amount > 99999999n) throw fail();
  return Number(amount);
}
function textField(value, max, required = true) {
  const s = typeof value === "string" ? value.trim() : "";
  if ((required && !s) || s.length > max || /[\u0000-\u001f]/.test(s)) throw new CheckoutError("Please check your shipping address.");
  return s;
}
function recipientFrom(a) {
  if (!a || typeof a !== "object") throw new CheckoutError("Enter your shipping address.");
  const country = textField(a.country_code, 2).toUpperCase();
  if (!/^[A-Z]{2}$/.test(country)) throw new CheckoutError("Select a country.");
  const state = textField(a.state_code, 50, ["US","CA","AU"].includes(country)).toUpperCase();
  const email = textField(a.email, 254);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new CheckoutError("Enter a valid email address.");
  return { name: textField(a.name, 100), address1: textField(a.address1, 150),
    address2: textField(a.address2, 150, false), city: textField(a.city, 100),
    state_code: state, country_code: country, zip: textField(a.zip, 20, ["US","CA","AU","GB"].includes(country)),
    email, phone: textField(a.phone, 40, false) };
}
function cartFrom(items) {
  if (!Array.isArray(items) || !items.length || items.length > 20) throw new CheckoutError("Choose 1–20 different items.");
  const combined = new Map();
  for (const item of items) {
    const id = Number(item.variantId), qty = Number(item.qty);
    if (!Number.isSafeInteger(id) || id <= 0 || !Number.isInteger(qty) || qty < 1 || qty > 10) throw new CheckoutError("Invalid cart item.");
    combined.set(id, (combined.get(id) || 0) + qty);
  }
  const cart = [...combined].map(([id, qty]) => ({id,qty}));
  if (cart.some(x => x.qty > 10) || cart.reduce((s,x) => s+x.qty,0) > 40) throw new CheckoutError("Maximum 10 of each variant and 40 total items.");
  return cart;
}
function pfHeaders(env) {
  return { Authorization: "Bearer " + env.PRINTFUL_API_KEY,
    ...(env.PRINTFUL_STORE_ID ? {"X-PF-Store-Id": env.PRINTFUL_STORE_ID} : {}) };
}
async function pfRequest(env, path, body) {
  const response = await fetch("https://api.printful.com" + path, {
    method: body ? "POST" : "GET",
    headers: {...pfHeaders(env), ...(body ? {"Content-Type":"application/json"} : {})},
    ...(body ? {body: JSON.stringify(body)} : {})
  });
  const data = await response.json();
  if (!response.ok || data.code >= 400 || !data.result) throw new CheckoutError(
    body ? "Printful could not calculate shipping for this cart and address. Check the address or try a different item." :
    "An item is no longer available or its price could not be verified.", 422);
  return data.result;
}
async function createCheckout(request, env) {
  // No live payments, no real orders, regardless of dashboard settings.
  if (!/^sk_test_/.test(env.STRIPE_SECRET_KEY || "") || !/^pk_test_/.test(env.STRIPE_PUBLISHABLE_KEY || "")) {
    throw new CheckoutError("Test checkout is not configured. Please contact the store.", 503);
  }
  if (!env.PRINTFUL_API_KEY) throw new CheckoutError("Shipping is temporarily unavailable.", 503);
  const raw = await request.text();
  if (raw.length > 16000) throw new CheckoutError("Cart request is too large.", 413);
  let body;
  try { body = JSON.parse(raw); } catch { throw new CheckoutError("Invalid request."); }
  const recipient = recipientFrom(body?.recipient);
  const cart = cartFrom(body?.items);
  if (!/^[a-zA-Z0-9-]{16,80}$/.test(body.attemptId || "")) throw new CheckoutError("Please retry checkout.");
  // Browser prices, shipping, totals and item names are never trusted.
  const lines = await Promise.all(cart.map(async ({id,qty}) => {
    const result = await pfRequest(env, "/sync/variant/" + id);
    const v = result.sync_variant;
    if (!v || Number(v.id) !== id || v.synced === false || /out[_ ]of[_ ]stock|discontinued|unavailable/i.test(String(v.availability_status || v.availability || ""))) {
      throw new CheckoutError("A selected variant is unavailable.");
    }
    if (String(v.currency).toUpperCase() !== "USD") throw new CheckoutError("A selected product is not priced in USD.");
    // If the individual variant response omits or misformats a retail price,
    // verify it against its own store product's fresh variant list.
    let price;
    try { price = cents(v.retail_price, "retail price for variant " + id); }
    catch (error) {
      const productId = Number(result.sync_product?.id || v.sync_product_id);
      if (!Number.isSafeInteger(productId) || productId <= 0) throw error;
      const product = await pfRequest(env, "/sync/products/" + productId);
      const confirmed = (product.sync_variants || []).find(x => Number(x.id) === id);
      if (!confirmed || String(confirmed.currency).toUpperCase() !== "USD") throw error;
      price = cents(confirmed.retail_price, "retail price for variant " + id);
    }
    if (price < 50) throw new CheckoutError("A product has an invalid retail price.");
    return {id,qty,price,name:String(v.name || result.sync_product?.name || "Digital Guts merch").slice(0,150)};
  }));
  // Estimates standard shipping and all supplier costs, without creating an order.
  const estimated = await pfRequest(env, "/orders/estimate-costs", {
    shipping:"STANDARD", recipient,
    items: lines.map(x => ({sync_variant_id:x.id, quantity:x.qty, retail_price:(x.price/100).toFixed(2)}))
  });
  const costs = estimated.costs;
  if (!costs || String(costs.currency).toUpperCase() !== "USD") throw new CheckoutError("Printful did not return a USD shipping estimate.", 502);
  const supplierShipping = cents(costs.shipping, "shipping cost", true);
  const supplierTotal = cents(costs.total, "fulfillment total", true);
  if (supplierShipping > supplierTotal || supplierTotal <= 0) throw new CheckoutError("The fulfillment estimate could not be verified.", 502);
  const subtotal = lines.reduce((s,x) => s+x.price*x.qty,0);
  const count = lines.reduce((s,x) => s+x.qty,0);
  // Recover the estimated processing fee attributable to shipping.
  const shipping = Math.ceil(supplierShipping / (1-FEE_RATE));
  const total = subtotal + shipping;
  const estimatedFee = Math.ceil(total * FEE_RATE) + FIXED_FEE;
  const estimatedMargin = total - supplierTotal - estimatedFee;
  if (estimatedMargin < MIN_MARGIN * count) {
    throw new CheckoutError("This cart cannot currently be safely priced for that destination. Please try another option or contact Digital Guts.", 422);
  }
  if (total > 99999999) throw new CheckoutError("Cart total is too large.");
  const params = new URLSearchParams();
  const put = (k,v) => params.set(k,String(v));
  put("mode","payment");
  // Pinned API version uses embedded (not newer embedded_page enum).
  put("ui_mode","embedded");
  put("redirect_on_completion","never");
  put("payment_method_types[0]","card");
  put("customer_email",recipient.email);
  put("adaptive_pricing[enabled]","false");
  put("expires_at",Math.floor(Date.now()/1000)+1800+60);
  // Keep the shipping address fixed; Stripe collects billing details, not a second shipping destination.
  put("custom_text[submit][message]","TEST ONLY. No real charge or shipment. Shipping is included in the total.");
  put("metadata[dg_test]","true");
  put("metadata[shipping_cents]",shipping);
  put("metadata[printful_shipping_cents]",supplierShipping);
  put("metadata[fulfillment_method]","STANDARD");
  put("metadata[cart]",JSON.stringify(lines.map(({id,qty})=>({id,qty}))));
  // Store only a destination summary in test metadata (no real recipient PII needed).
  put("metadata[destination]",recipient.country_code + " " + recipient.state_code);
  put("payment_intent_data[metadata][shipping_cents]",shipping);
  put("payment_intent_data[metadata][dg_test]","true");
  const addLine = (index,name,price,qty) => {
    const p = "line_items["+index+"]";
    put(p+"[price_data][currency]","usd");
    put(p+"[price_data][unit_amount]",price);
    put(p+"[price_data][product_data][name]",name);
    put(p+"[quantity]",qty);
  };
  lines.forEach((x,i)=>addLine(i,x.name,x.price,x.qty));
  addLine(lines.length,"Shipping & handling (standard)",shipping,1);
  const stripe = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method:"POST", headers: {
      Authorization:"Bearer "+env.STRIPE_SECRET_KEY,
      "Content-Type":"application/x-www-form-urlencoded",
      "Stripe-Version":"2025-02-24.acacia",
      "Idempotency-Key":"dg-test-"+body.attemptId
    }, body:params
  });
  const session = await stripe.json();
  if (!stripe.ok || !session.client_secret || session.livemode !== false || session.amount_total !== total) {
    // Do not leak upstream credentials or personal data in errors.
    throw new CheckoutError("Stripe could not prepare the test payment. Check the Worker and Stripe test logs.",502);
  }
  return {test:true,publishableKey:env.STRIPE_PUBLISHABLE_KEY,clientSecret:session.client_secret,
    subtotal,shipping,total,currency:"USD",items:lines.map(({name,qty,price})=>({name,qty,price}))};
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin") || "";
    const allowed = ORIGINS.includes(origin);
    const headers = {"Content-Type":"application/json","Access-Control-Allow-Origin":allowed ? origin : ORIGINS[0],
      "Access-Control-Allow-Methods":"GET, POST, OPTIONS","Access-Control-Allow-Headers":"Content-Type","Vary":"Origin"};
    const json = (data,status=200,noCache=false) => new Response(JSON.stringify(data), {
      status,headers:{...headers,...(noCache?{"Cache-Control":"no-store"}:{})}
    });
    if (request.method === "OPTIONS") return new Response(null,{headers});
    if (url.pathname === "/checkout") {
      if (request.method !== "POST") return json({error:"Use POST."},405,true);
      if (!allowed) return json({error:"Checkout is available on digitalguts.org only."},403,true);
      try { return json(await createCheckout(request,env),200,true); }
      catch (e) { return json({error:e instanceof CheckoutError ? e.message : "Checkout is temporarily unavailable."},e.status || 502,true); }
    }
    if (request.method !== "GET") return json({error:"Method not allowed."},405);
    if (url.pathname === "/") return json({message:"Digital Guts Store Backend Online"});
    if (url.pathname === "/test-stripe") {
      if (!env.STRIPE_SECRET_KEY) return json({connected:false,error:"Stripe key is missing"},500);
      const response = await fetch("https://api.stripe.com/v1/account",{headers:{Authorization:"Bearer "+env.STRIPE_SECRET_KEY}});
      const data = await response.json();
      return json({connected:response.ok,account:response.ok?data.id:undefined,error:response.ok?undefined:data.error?.message,
        priceValidationVersion:"2",testCheckoutConfigured:/^sk_test_/.test(env.STRIPE_SECRET_KEY||"")&&/^pk_test_/.test(env.STRIPE_PUBLISHABLE_KEY||"")},response.ok?200:502);
    }
    if (url.pathname === "/products") {
      if (!env.PRINTFUL_API_KEY) return json({connected:false,error:"Printful key is missing"},500);
      const pf = path => fetch("https://api.printful.com"+path,{headers:pfHeaders(env),cf:{cacheTtl:300,cacheEverything:true}});
      const listRes = await pf("/sync/products?limit=40");
      const listData = await listRes.json();
      if (!listRes.ok) return json({connected:false,error:listData.error?.message||listData.result||"Printful request failed"},listRes.status);
      const list = listData.result||[];
      const detailed = await Promise.all(list.map(async p=>{
        try {
          const r=await pf("/sync/products/"+p.id); if(!r.ok)return null;
          const d=(await r.json()).result;
          const variants=(d.sync_variants||[]).map(v=>{
            const preview=(v.files||[]).find(f=>f.type==="preview");
            return {id:v.id,name:v.name,color:v.color||null,size:v.size||null,price:v.retail_price,currency:v.currency,image:preview?.preview_url||v.product?.image||null};
          });
          const prices=variants.map(v=>parseFloat(v.price)).filter(n=>!isNaN(n));
          return {id:d.sync_product.id,name:d.sync_product.name,thumbnail:d.sync_product.thumbnail_url,
            minPrice:prices.length?Math.min(...prices):null,maxPrice:prices.length?Math.max(...prices):null,variants};
        } catch{return null;}
      }));
      return json({connected:true,products:detailed.filter(Boolean),total:listData.paging?.total??list.length});
    }
    return json({error:"Not found"},404);
  }
};
