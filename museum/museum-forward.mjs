// The historical GitHub route forwards to the same live D1-backed Museum.
const live='https://jimyass.com';
if(location.origin==='https://faissalness.github.io'){
 const slot=new URLSearchParams(location.search).get('slot'),hash=/^#[A-Za-z][A-Za-z0-9_-]{0,79}$/.test(location.hash)?location.hash:'';
 const dest=hash&&hash!=='#rental-spaces'?live+'/museum/archive.html'+hash:live+'/museum/'+(/^[123]$/.test(slot||'')?'?slot='+slot:hash==='#rental-spaces'?'?slot=1':'');
 location.replace(dest);
}
