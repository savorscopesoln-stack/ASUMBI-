import React from 'react';
import { Button } from '../../components/dashboard/DashboardKit';
import { newTopic } from './topicEditorUtil';

function Field({ label, children, hint }) {
  return <label className="dc-field"><span className="dc-field-label">{label}</span>{children}{hint && <span className="td-muted td-small">{hint}</span>}</label>;
}

export default function StructuredTopicEditor({ draft, onChange, lessonWord, hours }) {
  const updateStrand = (i, patch) => onChange(draft.map((s,j) => j === i ? {...s,...patch} : s));
  const updateTopic = (i, j, patch) => updateStrand(i, {subs:draft[i].subs.map((t,k) => k === j ? {...t,...patch} : t)});
  const removeStrand = (i) => {
    if (!window.confirm(`Delete group “${draft[i].name || `Group ${i+1}`}” and all its topics? This cannot be undone.`)) return;
    onChange(draft.filter((_,j)=>j!==i), {removeStrand:i});
  };
  const removeTopic = (i,j) => {
    if (!window.confirm(`Delete topic “${draft[i].subs[j].name || `Topic ${j+1}`}” and all its details? This cannot be undone.`)) return;
    onChange(draft.map((s,k)=>k===i ? {...s,subs:s.subs.filter((_,n)=>n!==j)} : s), {removeTopic:[i,j]});
  };
  return <div>
    <p className="td-muted td-small">Add a group, then fill in each topic. Enter one outcome, activity or question per line. Fields are optional except group, topic and number of {hours ? 'hours' : `${lessonWord}s`}.</p>
    {draft.map((s,i)=><section key={i} style={{border:'1px solid var(--border)',borderRadius:12,padding:14,marginBottom:12}} aria-label={`Group ${i+1}`}>
      <div className="dc-form-2"><Field label={`Group / strand ${i+1} name`}><input className="dc-input" maxLength={200} value={s.name} onChange={e=>updateStrand(i,{name:e.target.value})} placeholder="e.g. Nutrition" /></Field></div>
      {s.subs.map((t,j)=><div key={j} style={{border:'1px solid var(--border)',borderRadius:10,padding:12,marginTop:12}}>
        <b>Topic {j+1}</b>
        <div className="dc-form-2" style={{marginTop:8}}>
          <Field label={`Topic ${j+1} name`}><input className="dc-input" maxLength={200} value={t.name} onChange={e=>updateTopic(i,j,{name:e.target.value})} placeholder="e.g. Balanced diet" /></Field>
          <Field label={`${hours ? 'Hours' : `${lessonWord.charAt(0).toUpperCase()+lessonWord.slice(1)}s`} for topic ${j+1}`} hint="Enter a whole number from 1 to 60."><input className="dc-input" type="text" inputMode="numeric" value={t.lessons} onChange={e=>updateTopic(i,j,{lessons:e.target.value})} /></Field>
          <Field label={`Learning outcomes — topic ${j+1}`} hint="One per line; up to 20."><textarea className="dc-input dc-textarea" rows={3} value={t.slo} onChange={e=>updateTopic(i,j,{slo:e.target.value})} /></Field>
          <Field label={`Learning activities / experiences — topic ${j+1}`} hint="One per line; up to 20."><textarea className="dc-input dc-textarea" rows={3} value={t.exp} onChange={e=>updateTopic(i,j,{exp:e.target.value})} /></Field>
          <Field label={`Resources — topic ${j+1}`} hint="Up to 600 characters."><input className="dc-input" maxLength={600} value={t.resources} onChange={e=>updateTopic(i,j,{resources:e.target.value})} /></Field>
          <Field label={`Assessment — topic ${j+1}`} hint="Up to 300 characters."><input className="dc-input" maxLength={300} value={t.assessment} onChange={e=>updateTopic(i,j,{assessment:e.target.value})} /></Field>
          <Field label={`Inquiry questions — topic ${j+1} (optional)`} hint="One per line; up to 6."><textarea className="dc-input dc-textarea" rows={2} value={t.kiq} onChange={e=>updateTopic(i,j,{kiq:e.target.value})} /></Field>
        </div>
        <Button size="sm" variant="ghost" onClick={()=>removeTopic(i,j)}>Delete topic {j+1}</Button>
      </div>)}
      <div style={{display:'flex',gap:8,flexWrap:'wrap',marginTop:10}}><Button size="sm" disabled={s.subs.length >= 80} onClick={()=>updateStrand(i,{subs:[...s.subs,newTopic()]})}>Add topic</Button><Button size="sm" variant="ghost" onClick={()=>removeStrand(i)}>Delete group</Button></div>
    </section>)}
    <Button size="sm" disabled={draft.length >= 60} onClick={()=>onChange([...draft,{name:'',subs:[newTopic()]}])}>Add group and topic</Button>
  </div>;
}
