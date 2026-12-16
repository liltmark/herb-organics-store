/* Herb & Organics static site search — products + guides, no backend. */
(function(){
  var input=document.getElementById('site-search-input');
  var form=document.getElementById('site-search-form');
  var box=document.getElementById('search-results');
  var status=document.getElementById('search-status');
  var filter='All', index=[];
  function esc(s){return String(s||'').replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
  function score(item,terms){
    var title=item.title.toLowerCase(), desc=(item.desc||'').toLowerCase(),
        cat=(item.cat||'').toLowerCase(), tags=(item.tags||[]).join(' ').toLowerCase(), s=0;
    terms.forEach(function(t){
      if(title.indexOf(t)>-1)s+=10;
      if(tags.indexOf(t)>-1)s+=6;
      if(cat.indexOf(t)>-1)s+=4;
      if(desc.indexOf(t)>-1)s+=2;
    });
    if(item.type==='Product')s+=3;
    return s;
  }
  function render(){
    var q=(input.value||'').trim().toLowerCase();
    var terms=q?q.split(/\s+/):[];
    var rows=index.filter(function(item){
      if(filter!=='All'&&item.type!==filter&&item.cat!==filter)return false;
      if(!terms.length)return true;
      var hay=(item.title+' '+item.desc+' '+item.cat+' '+(item.tags||[]).join(' ')).toLowerCase();
      return terms.every(function(t){return hay.indexOf(t)>-1;});
    }).map(function(item){return {item:item,s:score(item,terms)};})
      .sort(function(a,b){return b.s-a.s;}).slice(0,60);
    status.textContent=q?rows.length+' result'+(rows.length===1?'':'s')+' for \u201c'+input.value.trim()+'\u201d'
                         :'Showing products and latest guides — type to search '+index.length+' pages.';
    if(!rows.length){box.innerHTML='<p>No matches found. Try \u201camla\u201d, \u201chair fall\u201d, \u201cdry skin\u201d or browse the <a href="/blog/">blog</a>.</p>';return;}
    box.innerHTML=rows.map(function(r){var i=r.item;
      return '<article style="display:flex;gap:16px;padding:16px 0;border-bottom:1px solid var(--line,#e5d9c3);">'
        +'<a href="'+esc(i.url)+'"><img src="'+esc(i.img)+'" alt="'+esc(i.title)+'" width="110" height="110" loading="lazy" style="width:110px;height:110px;object-fit:cover;border-radius:12px;"></a>'
        +'<div><p class="eyebrow" style="margin:0;">'+esc(i.type)+' · '+esc(i.cat)+(i.price?' · '+esc(i.price):'')+'</p>'
        +'<h2 style="margin:4px 0;font-size:1.25rem;"><a href="'+esc(i.url)+'">'+esc(i.title)+'</a></h2>'
        +'<p style="margin:0;">'+esc(i.desc)+'</p></div></article>';
    }).join('');
  }
  fetch('/search-index.json').then(function(r){return r.json();}).then(function(data){
    index=data;
    var q=new URLSearchParams(location.search).get('q');
    if(q)input.value=q;
    render();
  }).catch(function(){status.textContent='Search index could not load. Please browse the blog or shop pages.';});
  input.addEventListener('input',render);
  form.addEventListener('submit',function(e){e.preventDefault();
    history.replaceState(null,'','/search'+(input.value.trim()?'?q='+encodeURIComponent(input.value.trim()):''));
    render();});
  document.querySelectorAll('#search-filters [data-filter]').forEach(function(b){
    b.addEventListener('click',function(){filter=b.getAttribute('data-filter');render();});
  });
})();
