const CATALOG={tee250:{name:"AUREVA Signature Oversized Tee (250 GSM)",price:27000},tee300:{name:"AUREVA Signature Oversized Tee (300 GSM)",price:30000},joggers:{name:"AUREVA Signature Joggers",price:27000},"signature-shorts":{name:"AUREVA Signature Shorts",price:25000}};
const FX_RATE=1400;
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store"}});
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
async function ps(path,secret,init={}){return fetch("https://api.paystack.co"+path,{...init,headers:{authorization:"Bearer "+secret,"content-type":"application/json",...(init.headers||{})}});}
async function initialize(request,env,url){
 if(!env.PAYSTACK_SECRET_KEY)return json({message:"Online payment is not configured yet. Please contact AUREVA on WhatsApp."},503);
 let b;try{b=await request.json();}catch{return json({message:"Invalid checkout details."},400);}
 const email=String(b.email||"").trim(),name=String(b.name||"").trim(),phone=String(b.phone||"").trim(),address=String(b.address||"").trim(),currency=String(b.currency||"NGN").toUpperCase();
 if(!/^\S+@\S+\.\S+$/.test(email)||!name||!phone||!address)return json({message:"Please provide valid customer and delivery details."},400);
 if(!["NGN","USD"].includes(currency))return json({message:"Unsupported checkout currency."},400);
 if(!Array.isArray(b.items)||!b.items.length||b.items.length>30)return json({message:"Your cart is empty or contains too many lines."},400);
 let total=0;const lines=[];
 for(const item of b.items){const p=CATALOG[item?.sku],q=Number(item?.quantity),variant=String(item?.variant||"").trim().slice(0,120);if(!p||!Number.isInteger(q)||q<1||q>20||!variant)return json({message:"One or more cart items are invalid. Refresh your cart and try again."},400);total+=p.price*q;lines.push({product:p.name,variant,quantity:q,unit_price_ngn:p.price});}
 const amount=currency==="NGN"?total*100:Math.round(total/FX_RATE*100);
 if(currency==="NGN"&&amount<5000)return json({message:"Order total is below Paystack's minimum."},400);
 if(currency==="USD"&&amount<200)return json({message:"USD order total is below Paystack's $2 minimum."},400);
 const reference="AUREVA-"+crypto.randomUUID().replace(/-/g,"");
 const payload={email,amount,currency,reference,callback_url:url.origin+"/payment/callback",metadata:{brand:"AUREVA FASHION",customer_name:name,phone,delivery_address:address,naira_total:total,guide_exchange_rate:FX_RATE,items:lines}};
 let response;try{response=await ps("/transaction/initialize",env.PAYSTACK_SECRET_KEY,{method:"POST",body:JSON.stringify(payload)});}catch{return json({message:"Could not reach Paystack. Please try again."},502);}
 const result=await response.json().catch(()=>({}));
 if(!response.ok||!result.status||!result.data?.authorization_url)return json({message:result.message||"Paystack could not initialize payment. Check that this currency is enabled on your account."},502);
 return json({authorization_url:result.data.authorization_url,reference:result.data.reference});
}
async function callback(env,url){
 const ref=url.searchParams.get("reference")||url.searchParams.get("trxref");
 if(!ref||!env.PAYSTACK_SECRET_KEY)return new Response("Payment reference is missing or verification is unavailable.",{status:400});
 let response;try{response=await ps("/transaction/verify/"+encodeURIComponent(ref),env.PAYSTACK_SECRET_KEY);}catch{return new Response("Payment verification is temporarily unavailable. Contact AUREVA with your reference.",{status:502});}
 const r=await response.json().catch(()=>({})),tx=r.data,paid=response.ok&&r.status&&tx?.status==="success"&&tx.reference===ref;
 const amount=tx?(tx.currency==="USD"?"$"+(tx.amount/100).toFixed(2):"₦"+(tx.amount/100).toLocaleString("en-NG")):"";
 const heading=paid?"Payment successful":"Payment not confirmed";
 const message=paid?"Paystack has confirmed your payment. Keep your receipt. AUREVA FASHION will contact you to confirm your order and delivery.":"We could not confirm a successful payment. Do not pay again until you check your Paystack receipt or contact AUREVA with this reference.";
 const html='<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+heading+' | AUREVA</title><body style="margin:0;background:#080808;color:#fff;font:16px Arial;display:grid;min-height:100vh;place-items:center"><main style="max-width:520px;margin:24px;padding:32px;border:1px solid #555;background:#141414"><p style="letter-spacing:4px;color:#bbb">AUREVA FASHION</p><h1>'+heading+'</h1><p>'+esc(message)+'</p><p>Reference: <strong>'+esc(ref)+'</strong></p>'+(paid?'<p>Amount received: <strong>'+esc(amount)+'</strong></p>':'')+'<a style="color:#fff" href="/shop">Return to shop</a></main></body></html>';
 return new Response(html,{headers:{"content-type":"text/html; charset=utf-8","cache-control":"no-store"}});
}
export default{async fetch(request,env){const url=new URL(request.url);if(url.pathname==="/api/paystack/initialize"&&request.method==="POST")return initialize(request,env,url);if(url.pathname==="/payment/callback"&&request.method==="GET")return callback(env,url);if(url.pathname.startsWith("/api/"))return json({message:"API route not found."},404);return env.ASSETS.fetch(request);}};
