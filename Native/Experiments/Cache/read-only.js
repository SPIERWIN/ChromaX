(() => {
  if (location.origin !== 'http://localhost:57759') return;
  const entries = JSON.parse(localStorage.getItem('aioDevices') || '[]');
  const count = Array.isArray(entries) ? entries.filter(x => x && x.productId === 542).length : 0;
  // Read only: never write or reconstruct the entry during the persistence test.
  fetch(count === 1 ? './aio-preserved.txt' : './aio-missing.txt',{credentials:'omit',cache:'no-store',redirect:'error'}).catch(()=>{});
})();
