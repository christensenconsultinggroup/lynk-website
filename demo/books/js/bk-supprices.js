/* Books: Supplier prices as its own menu entry under Purchases */
/* demo only: give each sample client made-up supplier prices once, from its own invented suppliers */
const bkSpDemo=()=>{try{if(!(window.claude&&window.claude.__demo)||typeof spSample!=='function')return;const c=curClient();const k='bk.spSample-'+((c&&c.id)||c);if(lsGet(k))return;lsSet(k,'1');spSample()}catch(e){console.warn(e)}};
VIEWS.supprices=()=>{const b=$('supprices-body');if(!curClient())return b.innerHTML='<p class="empty">Open a client first.</p>';renderSupPrices(b)};
VIEWS.pricelists=()=>{const b=$('pricelists-body');if(!curClient())return b.innerHTML='<p class="empty">Open a client first.</p>';renderPriceLists(b)};
/* the merged supplier page (sup-catalog.js) replaces VIEWS.supprices after this file: add the demo step around whichever is last */
window.addEventListener('load',()=>{const f=VIEWS.supprices;VIEWS.supprices=(...a)=>{if(curClient()&&!(typeof spAll==='function'&&spAll().length))bkSpDemo();return f(...a)};if(typeof route==='function'&&route()==='supprices'&&typeof soon==='function')soon()});
