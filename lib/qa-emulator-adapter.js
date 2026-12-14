// Local emulator only. Fixed namespace and isolated fixture subtree.
export function createQaEmulatorAdapter(transport = fetch) {
  const url = 'http://127.0.0.1:9000/atomic_order_qa.json?ns=demo-tolimoli-qa';
  return {
    async read() {
      const res = await transport(url,{headers:{'X-Firebase-ETag':'true'},redirect:'error'});
      if (!res.ok) throw new Error('QA read failed');
      const version = res.headers.get('ETag');
      if (!version) throw new Error('Missing QA ETag');
      return {snapshot:await res.json(),version};
    },
    async compareAndSwap(version,next) {
      const res = await transport(url,{method:'PUT',headers:{'If-Match':version,'Content-Type':'application/json'},body:JSON.stringify(next),redirect:'error'});
      if (res.status===412) return false;
      if (!res.ok) throw new Error('QA write failed');
      return true;
    }
  };
}
