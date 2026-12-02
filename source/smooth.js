/* ============ SMOOTH MOBILE: no flicker, no lost typing, no scroll jumps ============ */
var LAST_HTML='',LAST_VIEW='',MODAL_HTML='',PENDING_RR=false;
function isTyping(){var a=document.activeElement;return !!(a&&/INPUT|TEXTAREA|SELECT/.test(a.tagName)&&a.type!=='checkbox'&&a.type!=='radio'&&a.type!=='button')}
function paintApp(html){var changedView=view!==LAST_VIEW;
  if(!changedView&&html===LAST_HTML)return;           // nothing changed: keep the page exactly as it is
  var y=window.scrollY;$('app').innerHTML=html;LAST_HTML=html;
  if(changedView){LAST_VIEW=view;window.scrollTo(0,0)}else if(Math.abs(window.scrollY-y)>2)window.scrollTo(0,y)}
function smoothRerender(openM,openT,hasModal){
  if(isTyping()){PENDING_RR=true;return}             // never wipe what the player is typing
  var mo=document.querySelector('.modal'),ms=mo?mo.scrollTop:0;
  render();
  if(hasModal&&openM&&!$('layer').querySelector('.rpos'))openMatch(openM);else if(hasModal&&openT)openTourney(openT);
  var m2=document.querySelector('.modal');if(m2&&ms)m2.scrollTop=ms}
document.addEventListener('focusout',function(){setTimeout(function(){if(PENDING_RR&&!isTyping()){PENDING_RR=false;rerender()}},250)});
(function(){function hook(){var L=$('layer');if(!L)return setTimeout(hook,50);
  new MutationObserver(function(){var open=!!L.innerHTML;document.body.classList.toggle('ab-lock',open);if(!open)MODAL_HTML=''}).observe(L,{childList:true})}hook()})();
