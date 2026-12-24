// One expanded product family at a time; ordinary details stay accessible.
const folds=[...document.querySelectorAll('.fj-home-folds details')];
for(const detail of folds)detail.addEventListener('toggle',()=>{
 if(detail.open)for(const peer of folds)if(peer!==detail)peer.open=false;
});
