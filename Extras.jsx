import React,{useRef} from 'react'
import {Plus,X,CornerDownRight} from 'lucide-react'
import {MAIN_ITEMS} from './catalogue'
import {Jewel} from './Motifs'
import {describe} from './ledger'
import {isExtra} from './pieces'

export function AddTypes({choose}){
 return <div className="grid types">{['Pendant','Charm',...MAIN_ITEMS.filter(c=>!['Pendant','Charm'].includes(c))].map(c=>
 <button key={c} onClick={()=>choose(c)}><Jewel i={MAIN_ITEMS.indexOf(c)}/>{c}</button>)}</div>
}
export function Parent({x,items}){
 const i=items.findIndex(a=>a.lineId===x.parentId)
 return i<0?null:<div className="parentLabel"><CornerDownRight/>Add-on for {i+1}. {items[i].category} · {describe(items[i])}</div>
}
export default function Extras({x,items,attach,link}){
 const dialog=useRef()
 const mains=items.filter(y=>y!==x&&!isExtra(y))
 const children=items.some(y=>y.parentId===x.lineId)
 return <>
 {!isExtra(x)&&<button className="extraFlag" onClick={()=>dialog.current.showModal()}><Plus/>Add add-on</button>}
 {!children&&(mains.length>0||isExtra(x))&&<details className="relink"><summary>{isExtra(x)?'Change linked item':'Link as add-on'}</summary>
 <label>Attached to<select value={x.parentId||(isExtra(x)?'_old':'')} onChange={e=>link(e.target.value)}>
 {isExtra(x)&&!x.parentId&&<option value="_old" disabled>Choose original item</option>}
 <option value="">Standalone item</option>
 {mains.map(m=><option key={m.lineId} value={m.lineId}>{items.indexOf(m)+1}. {m.category} · {describe(m)}</option>)}
 </select></label></details>}
 <dialog className="pair addonPicker" ref={dialog}>
 <div className="row"><h2>Add to {x.category.toLowerCase()}</h2><button className="quiet close" aria-label="Close picker" onClick={()=>dialog.current.close()}><X/></button></div>
 <small>{describe(x)}</small><AddTypes choose={c=>{dialog.current.close();attach(c)}}/></dialog>
 </>
}
