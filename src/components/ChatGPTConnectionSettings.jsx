import React,{useEffect,useState} from 'react';
import ModelGuidance from './ModelGuidance.jsx';
import {recommendedModels,resolveRecommendedModel} from './modelGuidance.js';
import {uiText} from '../i18n/index.js';
import {chatgptStatus,chatgptCall,connectionMessage,announceConnection,watchConnection,MODEL_KEY} from '../services/chatgptConnection.js';

export default function ChatGPTConnectionSettings(){
  const [status,setStatus]=useState(null),[models,setModels]=useState([]),[model,setModel]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  async function refresh(){ const state=await chatgptStatus();setStatus(state);return state; }
  useEffect(()=>{refresh();return watchConnection(refresh);},[]);
  useEffect(()=>{if(!status?.pending)return;const id=setInterval(async()=>{const state=await refresh();if(!state.pending){announceConnection();clearInterval(id);}},2000);return()=>clearInterval(id);},[status?.pending]);
  useEffect(()=>{let alive=true;setModels([]);setModel('');if(status?.connected)chatgptCall('models').then(list=>{if(!alive)return;const options=recommendedModels(list);const chosen=resolveRecommendedModel(list,localStorage.getItem(MODEL_KEY));setModels(options);setModel(chosen?.slug||'');if(chosen)localStorage.setItem(MODEL_KEY,chosen.slug);}).catch(e=>{if(alive)setError(e.message);});return()=>{alive=false;};},[status?.activeId,status?.connected]);
  async function action(name,body={}){setBusy(true);setError('');try{await chatgptCall(name,body);await refresh();announceConnection();}catch(e){setError(e.message);}finally{setBusy(false);}}
  async function connect(profileId){
    const popup=window.open('about:blank','_blank');if(!popup){setError(uiText('Allow pop-ups to connect ChatGPT.'));return;}
    popup.opener=null;setBusy(true);setError('');try{const result=await chatgptCall('connect',{profileId});popup.location.replace(result.url);await refresh();}catch(e){popup.close();setError(e.message);}finally{setBusy(false);}
  }
  return <div className='card'><h2>{uiText('ChatGPT connection')}</h2><p className='muted'>{uiText('Use your eligible ChatGPT plan to create tests automatically. Selected words and their text context are sent to OpenAI.')}</p>
    {!status ? <p>{uiText('Loading…')}</p> : !status.available ? <p>{uiText('Direct connection requires the local ChatGPT server. Run npm run dev:chatgpt and open http://127.0.0.1:5173. Manual generation remains available.')}</p> : <>
      <p role='status'>{uiText(status.connected?'Connected to ChatGPT':'Not connected')}{status.pending?' · '+uiText('Waiting for sign-in…'):''}</p>
      {status.profiles.length>0&&<label>{uiText('ChatGPT account')}<select value={status.activeId||''} disabled={busy||status.pending} onChange={e=>action('select',{profileId:e.target.value})}><option value='' disabled>{uiText('Select account')}</option>{status.profiles.map(p=><option key={p.id} value={p.id}>{p.label}</option>)}</select></label>}
      <div className='actions'>
        {status.pending?<button disabled={busy} onClick={()=>action('cancel')}>{uiText('Cancel')}</button>:<><button type='button' className='primary' data-oai-siwc-button disabled={busy} onClick={()=>connect(status.connected?undefined:status.activeId||undefined)}>{uiText(status.connected?'Add ChatGPT account':'Continue with ChatGPT')}</button>{status.profiles.length>0&&!status.connected&&<button disabled={busy} onClick={()=>connect()}>{uiText('Add ChatGPT account')}</button>}{status.connected&&<><button disabled={busy} onClick={()=>connect(status.activeId)}>{uiText('Reconnect')}</button><button disabled={busy} onClick={()=>action('disconnect')}>{uiText('Disconnect')}</button></>}</>}
        <a href='https://chatgpt.com/settings/usage' target='_blank' rel='noopener noreferrer'>{uiText('Manage usage')}</a>
      </div>
      {status.connected&&models.length>0&&<label>{uiText('AI model')}<select value={model} onChange={e=>{setModel(e.target.value);localStorage.setItem(MODEL_KEY,e.target.value);}}>{models.map(m=><option value={m.slug} key={m.slug}>{m.name}</option>)}</select></label>}
      {status.connected && <ModelGuidance model={models.find(item => item.slug === model)} models={models} />}
      {status.error&&<p role='alert' className='bad'>{connectionMessage(status.error)}</p>}
    </>}{error&&<p role='alert' className='bad'>{error}</p>}</div>;
}
