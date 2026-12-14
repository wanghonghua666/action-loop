export function makeSchedule(tasks,{start,end,repeat,time=''}){
 const valid=s=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&!Number.isNaN(new Date(s+'T12:00:00').valueOf());
 if(!valid(start)||!['once','daily','weekly'].includes(repeat))throw Error('日付を確認してください');
 if(time&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))throw Error('時間を確認してください');
 if(!tasks.length)throw Error('行動を1つ以上選んでください');
 if(repeat!=='once'&&(!valid(end)||end<start))throw Error('終了日を確認してください');
 const stop=repeat==='once'?start:end,out=[];let date=start,days=0;
 while(date<=stop){if(++days>366)throw Error('期間は366日以内にしてください');let clock=time?Number(time.slice(0,2))*60+Number(time.slice(3)):null;
  for(const t of tasks){if(!Number.isInteger(t.minutes)||t.minutes<1||t.minutes>240)throw Error('行動の時間を確認してください');if(clock!==null&&clock+t.minutes>1440)throw Error('日付をまたがない時間に変更してください');out.push({...t,date,time:clock===null?'':String(Math.floor(clock/60)).padStart(2,'0')+':'+String(clock%60).padStart(2,'0')});if(clock!==null)clock+=t.minutes}
  const d=new Date(date+'T12:00:00');d.setDate(d.getDate()+(repeat==='weekly'?7:1));date=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  if(new Date(date+'T12:00:00')-new Date(start+'T12:00:00')>366*86400000&&date<=stop)throw Error('期間は366日以内にしてください');
 }return out;
}
