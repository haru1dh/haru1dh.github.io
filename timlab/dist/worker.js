import { simulate, generateCandidates } from './engine.js';
self.onmessage = ({data}) => {
  const {id,kind,design,options,count} = data;
  try {
    const result=kind==='descriptors' ? generateCandidates(design,count) : simulate(design,options);
    self.postMessage({id,result});
  } catch(e) { self.postMessage({id,error:e.message||String(e)}); }
};
