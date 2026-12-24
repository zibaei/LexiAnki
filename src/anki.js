const URL='http://127.0.0.1:8765';
export async function anki(action,params={}) {
  let response;
  try {
    response=await fetch(URL,{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({action,version:6,params}),signal:AbortSignal.timeout(10000),credentials:'omit'});
  } catch {
    throw new Error('Could not connect to AnkiConnect. Keep Anki open and check the local connection.');
  }
  if(!response.ok) throw new Error('AnkiConnect: HTTP '+response.status);
  const data=await response.json();
  if(data.error) throw new Error('AnkiConnect: '+data.error);
  return data.result;
}
