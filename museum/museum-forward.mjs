// The historical GitHub route forwards to the same live D1-backed Museum.
const live='https://fj-studio-commerce.jimyass.workers.dev';
if(location.origin==='https://faissalness.github.io'){
 const slot=new URLSearchParams(location.search).get('slot'),hash=location.hash;
 const dest=hash&&hash!=='#rental-spaces'?live+'/museum/archive.html'+hash:live+'/museum/'+(/^[123]$/.test(slot||'')?'?slot='+slot:hash==='#rental-spaces'?'?slot=1':'');
 location.replace(dest);
}
