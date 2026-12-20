// The active document and its diagrams move together in one IndexedDB transaction.
window.openDesk = async function({settings, diagrams, defaults, refresh}) {
  const byId = id => document.getElementById(id);
  const status = message => {
    byId('saved').textContent = message;
    byId('docState').textContent = message;
  };
  const library = byId('documents');
  const menu = byId('documentList');
  const studio = document.querySelector('.studio');
  studio.inert = library.inert = true;
  let db, current, revision = 0;
  const transact = (mode, run) => new Promise((resolve,reject) => {
    const tx = db.transaction('pages',mode);
    const task = run(tx.objectStore('pages'));
    tx.oncomplete = () => resolve(task.result);
    tx.onabort = () => reject(tx.error);
  });
  function restore(doc) {
    current = doc.id;
    menu.value = current;
    Object.assign(settings,defaults,doc.settings);
    for(const key of Object.keys(diagrams)) delete diagrams[key];
    Object.assign(diagrams,doc.diagrams);
    refresh();
  }
  function add(doc) {
    menu.add(new Option(doc.name,doc.id));
  }
  function fresh(name) {
    return {name, id:crypto.randomUUID?.() || crypto.getRandomValues(new Uint32Array(4)).join('-'), settings:{...defaults,text:''}, diagrams:{}};
  }
  function save() {
    const version = ++revision;
    status('Saving…');
    const doc = {id:current,name:menu.selectedOptions[0].text,settings,diagrams,updated:Date.now()};
    return transact('readwrite', store => {
      store.put(doc);
      return store.put({id:'active', value:current});
    }).then(() => {
      if(version===revision) status('Saved on this device');
      return true;
    }, () => {
      status('Not saved · check browser storage');
      return false;
    });
  }
  async function change(action) {
    studio.inert = library.inert = true;
    try {
      if(await save()) await action();
    } catch {
      status('Could not change documents');
    } finally {
      menu.value = current;
      studio.inert = library.inert = false;
    }
  }
  try {
    db = await new Promise((resolve,reject) => {
      const request = indexedDB.open('inkhand-documents',1);
      request.onupgradeneeded = () => request.result.createObjectStore('pages',{keyPath:'id'});
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(new Error("Document storage is blocked by another tab"));
    });
    const all = await transact('readonly', store => store.getAll());
    const active = all.find(doc=>doc.id==='active')?.value;
    const docs = all.filter(doc=>doc.id!=='active');
    if(!docs.length) {
      const original = fresh(settings.hTitle || 'My first document');
      add(original);
      current = original.id;
      menu.value = current;
      await save();
    } else {
      docs.forEach(add);
      restore(docs.find(doc=>doc.id===active) || docs[0]);
      status('Saved on this device');
    }
    menu.onchange = () => {
      const target = menu.value;
      menu.value = current;
      change(async () => {
        const doc = await transact('readonly', store=>store.get(target));
        if(!doc) throw Error("Document no longer exists");
        restore(doc);
        await save();
      });
    };
    for(const kind of ['New','Copy','Rename']) {
      byId('doc'+kind).onclick = () => {
        const old = menu.selectedOptions[0].text;
        const name = prompt('Document name',kind==='New'?'':old+(kind==='Copy'?' copy':''))?.trim();
        if(!name) return;
        change(async () => {
          if(kind==='Rename') menu.selectedOptions[0].text = name;
          else {
            const doc = fresh(name);
            if(kind==='Copy') {
              doc.settings = {...settings};
              doc.diagrams = {...diagrams};
            }
            add(doc);
            restore(doc);
          }
          await save();
        });
      };
    }
    byId('docDelete').onclick = () => {
      if(menu.length===1) return status('Create another document before deleting this one');
      if(!confirm('Delete “'+menu.selectedOptions[0].text+'” and its diagrams?')) return;
      change(async () => {
        const option = menu.selectedOptions[0];
        const next = Array.from(menu.options).find(o=>o!==option).value;
        const doc = await transact('readonly', store=>store.get(next));
        if(!doc) throw Error();
        await transact('readwrite', store=>{
          store.delete(current);
          return store.put({id:'active',value:next});
        });
        option.remove();
        restore(doc);
      });
    };
    library.inert = false;
    return save;
  } catch {
    library.inert=false;
    library.querySelectorAll('button:not(.addhand),select').forEach(el=>el.disabled=true);
    const warn = () => status('Storage unavailable · export before closing');
    warn();
    return warn;
  } finally {
    studio.inert = false;
  }
};
