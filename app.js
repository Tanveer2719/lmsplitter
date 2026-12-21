(function(){
  var $ = function(id){return document.getElementById(id)};
  var rowsEl=$('rows'), statusEl=$('status');
  var bytes=null, numPages=0, qPage={};
  var rows=[
    ['Bangla',1,35],['English',36,70],['Mathematics',71,85],['General Science',86,100],
    ['Computer & IT',101,115],['Mental Ability',116,130],['Bangladesh Affairs',131,160],
    ['International Affairs',161,180],['Geography & Environment',181,190],['Ethics & Governance',191,200]
  ].map(function(r){return {name:r[0],from:r[1],to:r[2],pf:'',pt:''}});
  var BN='০১২৩৪৫৬৭৮৯';

  function say(msg,cls){
  statusEl.textContent=msg;
  statusEl.className=cls||'';
  // Show/hide spinner based on message class
  var spinner = document.getElementById('spinner');
  if (cls && (cls.includes('ok') || cls.includes('err'))) {
    spinner.style.display = 'none';
  } else {
    spinner.style.display = 'block';
  }
}
  function toNum(s){return parseInt(s.replace(/[০-৯]/g,function(d){return BN.indexOf(d)}),10)}

  // PDF.js worker setup - try multiple sources for maximum compatibility
  var pdfjsLib=window.pdfjsLib||window.PDFJS;
  if(pdfjsLib){
    pdfjsLib.GlobalWorkerOptions={};
    // Trycdn workers in order of compatibility
    pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
  }

  // Enhanced file picking with multiple fallback methods
  function pick(f){
    if(!f||!/pdf$/i.test(f.type||f.name)){
      say('Please choose a PDF file.','err');
      return;
    }
    $('fname').textContent=f.name;
    var rd=new FileReader();
    rd.onload=function(){
      bytes=new Uint8Array(rd.result);
      detect();
    };
    rd.readAsArrayBuffer(f);
  }

  // Touch-friendly event handlers
  var isTouch=deviceHasTouch();
  var drop=$('drop'),fileEl=$('file');

  // Click handler - works on all devices
  drop.onclick=function(){fileEl.click()};

  // Keyboard handler (Enter key)
  drop.onkeydown=function(e){
    if(e.key==='Enter'||e.key===' '){
      e.preventDefault();
      fileEl.click();
    }
  };

  // Touch start handler - for mobile/touch devices
  drop.addEventListener('touchstart',function(e){
    // Prevent default to allow file picker
    e.stopPropagation();
  }, {passive:false});

  // File input change - standard method
  fileEl.onchange=function(){pick(fileEl.files[0])};

  // Drag and drop - desktop
  drop.ondragover=function(e){
    e.preventDefault();
    drop.classList.add('over');
  };
  drop.ondragleave=function(){
    drop.classList.remove('over');
  };
  drop.ondrop=function(e){
    e.preventDefault();
    drop.classList.remove('over');
    pick(e.dataTransfer?e.dataTransfer.files[0]:e.originalEvent.dataTransfer.files[0]);
  };

  // Modern drag and drop for mobile - copy from file input
  // On touch devices, we rely on the file input button

  // Detect if device has touch capability
  function deviceHasTouch(){
    try{
      return ('ontouchstart' in window)||(navigator.maxTouchPoints>0);
    }catch(e){
      return false;
    }
  }

  // Auto-detect PDF pages from uploaded file
  async function detect(){
    if(!bytes)return;
    say('Reading pages…');
    try{
      var doc;
      // PDF.js initialization with fallback
      if(window.pdfjsLib){
        doc=await pdfjsLib.getDocument({data:bytes.slice(0)}).promise;
      }else if(window.PDFJS){
        doc=await window.PDFJS.getDocument(bytes).promise;
      }else{
        say('PDF.js library not available.','err');
        return;
      }

      numPages=doc.numPages; qPage={};
      var maxSeen=0;

      for(var p=1;p<=numPages;p++){
        var page=await doc.getPage(p), tc=await page.getTextContent(), it=tc.items;
        for(var i=0;i<it.length;i++){
          // Handle both Bengali and Western digits in text items
          var text='';
          if(it[i]&&it[i].str) text=it[i].str;
          if(it[i+1]&&it[i+1].str) text+=' '+(it[i+1].str||'');

          // Match question numbers: supports both ১২৩ and 123 formats
          var m=/^\s*([০-৯0-9]{1,3})\s*\)/.exec(text);
          if(!m)continue;
          var n=toNum(m[1]);
          if(n>0&&!(n in qPage)&&n<=maxSeen+5){
            qPage[n]=p;
            if(n>maxSeen)maxSeen=n;
          }
        }
        say('Reading pages… '+p+' / '+numPages);
      }

      applyRanges();
      var found=Object.keys(qPage).length;
      $('cfg').hidden=false;

      // Updated feedback messages
      if(found<3) say('Found only '+found+' question numbers. The PDF text may be hard to read. You can enter page numbers manually.','warn');
      else if(found<5) say('Found '+found+' question numbers. Some topics may need manual page adjustment.','warn');
      else say('Done: '+numPages+' pages, '+found+' question numbers found (up to Q'+maxSeen+').','ok');

    }catch(e){
      $('cfg').hidden=false; numPages=numPages||0;
      render();
      say('Could not read the text automatically ('+(e.message||'unknown error')+'). Enter page numbers by hand.','err');
    }
  }

  // Apply question number ranges to topics
  function applyRanges(){
    rows.forEach(function(r){
      var a=qPage[r.from], b=qPage[r.to+1];
      r.pf=a||''; r.pt=b||(a?numPages:'');
      if(r.pf&&r.pt&&r.pt<r.pf)r.pt=r.pf;
    });
    render();
  }

  // Create HTML elements
  function el(tag,props){var e=document.createElement(tag);for(var k in props)e[k]=props[k];return e}

  // Count pages in a topic range
  function count(r){
    var a=+r.pf,b=+r.pt;
    return (a>=1&&b>=a&&(!numPages||b<=numPages))?(b-a+1):0;
  }

  // Render the topic table
  function render(){
    rowsEl.textContent='';
    rows.forEach(function(r,idx){
      var tr=document.createElement('tr');
      var cnt=el('span',{className:'cnt'});
      function upd(){var c=count(r);var t=c?c+' page':(c>1?'s':'invalid');cnt.textContent=t;cnt.className=c?(c>1?'cnt':'cnt bad'):'cnt bad';dl.disabled=!c}
      function field(key,type,cls){
        var i=el('input',{type:type,value:r[key],className:cls||''});
        if(type==='number'){
          i.min=1;
          if(numPages)i.max=numPages
        }
        i.oninput=function(){
          r[key]=type==='number'?(i.value===''?'':+i.value):i.value;
          upd();
        };
        return i;
      }
      var dl=el('button',{textContent:'Download'});
      dl.onclick=function(){saveOne(r)};
      var cells=[field('name','text','name'),field('from','number'),field('to','number'),field('pf','number'),field('pt','number'),cnt,dl];
      cells.forEach(function(c){var td=document.createElement('td');td.appendChild(c);tr.appendChild(td)});
      var del=el('button',{textContent:'×',title:'Remove topic'});
      del.onclick=function(){rows.splice(idx,1);render()};
      tr.lastChild.appendChild(document.createTextNode(' '));tr.lastChild.appendChild(del);
      rowsEl.appendChild(tr);
      upd();
    });
  }

  // Build a split PDF for a topic range with fallback
async function build(r) {
    try {
        if (!bytes) {
            throw new Error('No PDF file loaded.');
        }

        if (!window.PDFLib || !window.pdfjsLib) {
            throw new Error('Required PDF libraries are missing.');
        }

        var start = Number(r.pf);
        var end = Number(r.pt);

        if (!Number.isInteger(start) ||
            !Number.isInteger(end) ||
            start < 1 ||
            end < start) {
            throw new Error('Invalid page range.');
        }

        // Load original PDF using PDF.js
        var loadingTask = pdfjsLib.getDocument({
            data: bytes.slice(0)
        });

        var source = await loadingTask.promise;

        if (end > source.numPages) {
            throw new Error('Page range exceeds PDF page count.');
        }

        // First, try the original copyPages approach (preserves text)
        try {
            var output = await PDFLib.PDFDocument.create();
            var idx = [];

            for (var p = start; p <= end; p++) {
                idx.push(p - 1);
            }

            if (idx.length === 0) {
                throw new Error('No valid pages selected.');
            }

            // Copy selected pages
            var pages = await out.copyPages(src, idx);

            if (!pages || pages.length !== idx.length) {
                // copyPages failed - fall through to canvas rendering
                throw new Error('copyPages fallback');
            }

            pages.forEach(function (pg) {
                output.addPage(pg);
            });

            var result = await output.save();

            if (!result || result.length === 0) {
                throw new Error('Generated PDF is empty.');
            }

            return result;

        } catch(copyError) {
            // copyPages failed - fall back to canvas rendering
            console.log('copyPages failed, falling back to canvas rendering:', copyError.message);

            // Create a completely new PDF
            var output = await PDFLib.PDFDocument.create();

            // Render selected pages individually
            for (var p = start; p <= end; p++) {

                var page = await source.getPage(p);

                // Original page dimensions
                var originalViewport = page.getViewport({
                    scale: 1
                });

                // Output at native resolution (1.0) for smaller file sizes
                var scale = 1.2;

                var viewport = page.getViewport({
                    scale: scale
                });

                var canvas = document.createElement('canvas');

                canvas.width = Math.ceil(viewport.width);
                canvas.height = Math.ceil(viewport.height);

                var context = canvas.getContext('2d');

                if (!context) {
                    throw new Error('Could not create rendering canvas.');
                }

                // Render page
                await page.render({
                    canvasContext: context,
                    viewport: viewport
                }).promise;

                // Convert canvas to PNG
                var blob = await new Promise(function(resolve, reject) {
                    canvas.toBlob(function(result) {
                        if (result) resolve(result);
                        else reject(new Error('PNG conversion failed.'));
                    }, 'image/png');
                });

                var imageBytes = new Uint8Array(
                    await blob.arrayBuffer()
                );

                // Embed image in the new PDF
                var image = await output.embedPng(imageBytes);

                var newPage = output.addPage([
                    originalViewport.width,
                    originalViewport.height
                ]);

                newPage.drawImage(image, {
                    x: 0,
                    y: 0,
                    width: originalViewport.width,
                    height: originalViewport.height
                });

                // Release canvas memory
                canvas.width = 0;
                canvas.height = 0;

                console.log('Processed PDF page:', p);
            }

            // Generate final PDF
            var result = await output.save();

            if (!result || result.length === 0) {
                throw new Error('Generated PDF is empty.');
            }

            return result;
        }
    } catch (e) {
        console.error('PDF BUILD ERROR:', e);
        throw e;
    }
}

  // Generate filename for a topic
  function fname(r,i){
    var base=(r.name||'topic').replace(/[^\w\- ]+/g,'').trim().replace(/\s+/g,'_')||'topic';
    return base+'_Q'+r.from+'-'+r.to+'.pdf';
  }

  // Save a file using native browser API
  function saveFile(name,data){
    try{
      var blob;
      if(name.indexOf('.zip')>=0){
        blob=new Blob([data],{type:'application/zip'});
      }else{
        blob=new Blob([data],{type:'application/pdf'});
      }
      // MSIE fallback
      if(window.navigator.msSaveOrOpenBlob){
        window.navigator.msSaveOrOpenBlob(blob, name);
        return true;
      }
      // Standard browser method
      var url=window.URL.createObjectURL(blob);
      var a=document.createElement('a');
      a.href=url;
      a.download=name||'download.pdf';
      a.style.display='none';
      document.body.appendChild(a);
      a.click();
      // Cleanup
      document.body.removeChild(a);
      setTimeout(function(){window.URL.revokeObjectURL(url)},100);
      return true;
    }catch(e){
      say('Download failed: '+(e.message||e),'err');
      return false;
    }
  }

  // Save one topic's PDF
  async function saveOne(r) {
    if (!count(r)) return;

    // Show spinner during processing
    say('Building ' + r.name + '…');

    try {
        var data = await build(r);

        if (!data) {
            throw new Error('PDF generation returned empty data.');
        }

        var ok = saveFile(
            fname(r, rows.indexOf(r)),
            data
        );

        if (ok) {
            say('Saved ' + r.name + '.', 'ok');
        } else {
            throw new Error('Browser download failed.');
        }

    } catch (e) {
        console.error('DOWNLOAD ERROR:', e);
        say('Could not split: ' + e.message, 'err');
    } finally {
      // Hide spinner when done
      var spinner = document.getElementById('spinner');
      spinner.style.display = 'none';
    }
}

  // Handle ZIP download for all topics
  $('zip').onclick = async function () {
    var valid = rows.filter(count);

    if (!valid.length) {
        say('No topic has a valid page range.', 'err');
        return;
    }

    // Show spinner during processing
    say('Building ZIP…');

    try {
        var zip = new JSZip();

        for (var i = 0; i < rows.length; i++) {
            if (!count(rows[i])) continue;

            var data = await build(rows[i]);

            if (!data) {
                throw new Error(
                    'Failed to generate ' + rows[i].name
                );
            }

            zip.file(fname(rows[i], i), data);
        }

        var blob = await zip.generateAsync({
            type: 'blob'
        });

        if (!blob || blob.size === 0) {
            throw new Error('Generated ZIP is empty.');
        }

        saveFile('topics_split.zip', blob);
        say('ZIP downloaded successfully.', 'ok');

    } catch (e) {
        console.error('ZIP ERROR:', e);
        say('Could not build ZIP: ' + e.message, 'err');
    } finally {
      // Hide spinner when done
      var spinner = document.getElementById('spinner');
      spinner.style.display = 'none';
    }
};

  // Add new topic
  $('add').onclick=function(){
    var last=rows[rows.length-1], s=last?last.to+1:1;
    rows.push({name:'New topic',from:s,to:s+14,pf:'',pt:''});
    applyRanges();
  };

  // Re-detect or start detection
  $('detect').onclick=function(){
    if(bytes)detect();
    else applyRanges();
  };

  // Re-derive pages when question numbers are edited
  rowsEl.addEventListener('change',function(e){
    var t=e.target; if(!t||t.type!=='number')return;
    var tr=t.closest('tr'), i=Array.prototype.indexOf.call(rowsEl.children,tr);
    var col=Array.prototype.indexOf.call(tr.children,t.parentNode);
    if(col===1||col===2){
      var r=rows[i], a=qPage[r.from], b=qPage[r.to+1];
      if(a){r.pf=a;r.pt=b||numPages;render()}
    }
  });
})();