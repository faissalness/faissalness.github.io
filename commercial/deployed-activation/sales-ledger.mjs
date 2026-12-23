export const billingCountry=v=>typeof v==='string'&&/^[A-Z]{2}$/.test(v)&&v!=='XX'?v:null;
export async function recordReceipt(db,{ref,orderId,sku,amount,country,initialCountry,start=null,end=null}){
 const annual=sku==='studio_annual_page';
 if(!((annual&&/^in_[A-Za-z0-9]{6,200}$/.test(ref)&&amount===1000)||(!annual&&sku==='museum_slot_rental'&&/^cs_live_[A-Za-z0-9]{8,200}$/.test(ref)&&amount===500)))throw Error('Invalid receipt reference');
 await db.prepare('INSERT OR IGNORE INTO merchant_receipts(provider_ref,order_id,sku,amount_minor,currency,buyer_billing_country,initial_billing_country,period_start,period_end,recorded_at) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(ref,orderId,sku,amount,'usd',billingCountry(country),billingCountry(initialCountry),start,end,Math.floor(Date.now()/1000)).run();
 const r=await db.prepare('SELECT * FROM merchant_receipts WHERE provider_ref=?').bind(ref).first();
 if(!r||r.order_id!==orderId||r.sku!==sku||r.amount_minor!==amount||r.currency!=='usd'||r.period_start!==start||r.period_end!==end)throw Error('Receipt already associated with another order');
 return r;
}
