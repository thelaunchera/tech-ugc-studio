import {db,json,error,requireAuth} from '@appdeploy/sdk';
import type {RouterRoutes} from '@appdeploy/sdk';
type Prefs={owner:string;inquiries:boolean;followups:boolean;deliveries:boolean;payments:boolean;content:boolean;tasks:boolean};
export const defaults={inquiries:true,followups:true,deliveries:true,payments:true,content:true,tasks:true};
const table=(owner:string)=>'ugc_notify_'+owner.replace(/[^A-Za-z0-9]/g,'');
export async function inquiryPushEnabled(owner:string):Promise<boolean>{
 const [saved]=await db.get<Prefs>(table(owner),['settings'],{consistent:true});
 return saved?.owner===owner?saved.inquiries!==false:true;
}
export const notificationPrefsRoutes:RouterRoutes={
 'GET /api/notification-preferences':[requireAuth(),async({user})=>{
  const owner=user!.userId;
  const [saved]=await db.get<Prefs>(table(owner),['settings'],{consistent:true});
  return json(saved?.owner===owner?
    Object.fromEntries(Object.keys(defaults).map(key=>[key,typeof (saved as unknown as Record<string,unknown>)[key]==='boolean'?(saved as unknown as Record<string,boolean>)[key]:true]))
    :defaults);
 }],
 'PUT /api/notification-preferences':[requireAuth(),async({user,body})=>{
  const source=body as Record<string,unknown>;
  if(!source||typeof source!=='object'||Array.isArray(source)||
   Object.keys(defaults).some(key=>typeof source[key]!=='boolean'))return error('Preferencias inválidas',400);
  const owner=user!.userId;
  const values={owner,...Object.fromEntries(Object.keys(defaults).map(key=>[key,source[key]]))};
  const [old]=await db.get<Prefs>(table(owner),['settings'],{consistent:true});
  const [ok]=old?
   await db.tx.update(table(owner),[{id:'settings',record:values}]):
   await db.tx.add(table(owner),[{id:'settings',...values}]);
  return ok?json({saved:true}):error('No se pudieron guardar preferencias',503);
 }]
};
