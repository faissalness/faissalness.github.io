// Exact internal destinations only; never accept an absolute or encoded redirect.
export function safeSignInNext(value){
 if(typeof value==='string'&&value.length<=150&&(/^\/(studio|museum|custom-sites|order|bot|starter-pack|content-admin|messages)\/$/.test(value)||/^\/museum\/\?slot=[123]$/.test(value)||value==='/museum/collectibles/'||/^\/studio\/\?step=publish(?:&host=(?:fj|drop|pages|boom|github|netlify|firebase|neocities|gitlab))?(?:&draft=[a-f0-9]{32})?(?:&sites=1)?$/.test(value)||/^\/(?:bot|site-message)\/\?site=(?:[a-z0-9][a-z0-9-]{1,39}|x_[a-f0-9]{32})$/.test(value)))return value;
 return '/studio/';
}
