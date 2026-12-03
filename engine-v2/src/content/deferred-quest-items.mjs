// Nazwa z main dla przedmiotu, którego definicja nie jest jeszcze wydana.
export const deferredItemNames={'stara-pamiatka-rodzinna':'Stara Pamiątka Rodzinna'};
// Explicit unreleased content; never exempt loot, rewards or other quest steps.
export function isDeferredQuestItem(questId,stepIndex,itemId){
 return questId==='central-forest-fisherman'&&stepIndex===3&&itemId==='stara-pamiatka-rodzinna';
}
