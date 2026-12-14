export function completionDecision(tasks,id,done,today,celebrated=[]){
 const task=tasks.find(t=>t.id===id);const daily=tasks.filter(t=>t.date===today);
 const before=daily.filter(t=>t.done).length;
 const changed=!!task&&task.done!==done;
 const after=before+(changed&&task.date===today?(done?1:-1):0);
 return {changed,before,after,total:daily.length,celebrate:changed&&done&&task.date===today&&daily.length>0&&after===daily.length&&!celebrated.includes(today)};
}
