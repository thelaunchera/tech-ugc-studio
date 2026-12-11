import { router, json, error, requireAuth, db } from '@appdeploy/sdk';
import { portfolioRoutes } from './portfolio';
import { inquiryRoutes } from './inquiries';
import { mediaRoutes } from './media';
import { qaRoutes } from './qa';
import { releaseRoutes } from './portfolio-releases';
import { starterRoutes } from './starter';
import { notificationPrefsRoutes } from './notification-preferences';
import { promptLibraryRoutes } from './prompt-library';

type Item = {
  owner: string;
  module: string;
  values: Record<string, string>;
  updatedAt: number;
};
const table = (userId: string) => 'ugc_' + userId.replace(/[^a-zA-Z0-9]/g, '');
const validText = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length > 0;
const validValues = (value: unknown): value is Record<string, string> =>
  value !== null &&
  typeof value === 'object' &&
  !Array.isArray(value) &&
  Object.entries(value).every(
    ([key, entry]) => key.length > 0 && key !== 'id' && key !== '__proto__' && typeof entry === 'string'
  );
const approvalReady=(values:Record<string,string>)=>
  values.Aprobado!=='Sí'||(
    !!values.Título?.trim()&&!!values.Descripción?.trim()&&
    !!(values.MediaId||values.VideoId||values.Imagen||values.Video||values['Video externo'])
  );
const fingerprint = (values: Record<string, string>) =>
  JSON.stringify(
    Object.entries(values)
      .filter(([, v]) => v.trim() !== '')
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => [k, v.trim()])
  );

async function listAll(owner: string): Promise<Array<Item & { id: string }>> {
  const results: Array<Item & { id: string }> = [];
  let nextToken: string | undefined;
  do {
    const page = await db.list<Item>(table(owner), {
      limit: 100,
      nextToken,
      appdeploy_system_id: true,
    });
    for (const item of page.items)
      if (item.owner === owner)
        results.push({ ...item, id: item.__appdeploy_ddb_id });
    nextToken = page.nextToken;
  } while (nextToken);
  return results;
}
export const handler = router({
  ...portfolioRoutes,
  ...inquiryRoutes,
  ...mediaRoutes,
  ...qaRoutes,
  ...releaseRoutes,
  ...starterRoutes,
  ...notificationPrefsRoutes,
  ...promptLibraryRoutes,
  'GET /api/_healthcheck': [async () => json({ ok: true })],
  'GET /api/dashboard': [
    requireAuth(),
    async ({user}) => {
      const all = await listAll(user!.userId);
      const modules = ['Ideas','Producción','Inquiries','CRM','Campañas','Portfolio','Tareas','Entregas','Ingresos','Calendario'];
      const counts=Object.fromEntries(modules.map(name=>[name,0])) as Record<string,number>;
      for(const row of all)if(row.module in counts)counts[row.module]++;
      const pendingInquiries=all.filter(row=>row.module==='Inquiries'&&
        ['','Nueva','New','Pendiente'].includes(row.values.Estado||'')).length;
      const today=new Date().toISOString().slice(0,10);
      const pending=all.filter(row=>row.module==='Tareas'&&
        !['Completada','Completado','Hecho','Done','Terminada'].includes(row.values.Estado||''));
      const dated=pending.filter(row=>/^\d{4}-\d{2}-\d{2}$/.test(row.values.Fecha||''))
        .sort((a,b)=>(a.values.Fecha||'').localeCompare(b.values.Fecha||''));
      const overdueTasks=dated.filter(row=>row.values.Fecha<today).length;
      return json({counts,pendingInquiries,overdueTasks,
        dueTasks:dated.slice(0,5).map(row=>({title:row.values.Título||'Sin título',
          date:row.values.Fecha,priority:row.values.Prioridad||''}))});
    },
  ],

  'GET /api/records': [
    requireAuth(),
    async ({ user, query }) => {
      if (!validText(query.module)) return error('Módulo requerido', 400);
      const items = await listAll(user!.userId);
      return json({
        records: items
          .filter(row => row.module === query.module)
          .map(row => ({ ...row.values, id: row.id })),
      });
    },
  ],
  'POST /api/records': [
    requireAuth(),
    async ({ user, body }) => {
      const item = body as { module?: unknown; values?: unknown };
      if (!validText(item?.module) || !validValues(item?.values))
        return error('Datos inválidos', 400);
      if(item.module==='Portfolio'&&!approvalReady(item.values as Record<string,string>))
        return error('Una muestra aprobada necesita título, descripción y foto o video',400);
      const all = await listAll(user!.userId);
      const dup = all.some(
        row =>
          row.module === item.module &&
          fingerprint(row.values) ===
            fingerprint(item.values as Record<string, string>)
      );
      if (dup) return error('Este registro ya existe', 409);
      const [id] = await db.add(table(user!.userId), [
        {
          owner: user!.userId,
          module: item.module,
          values: item.values,
          updatedAt: Date.now(),
        },
      ]);
      return id ? json({ id }, 201) : error('No se pudo crear', 500);
    },
  ],
  'PUT /api/records/:id': [
    requireAuth(),
    async ({ user, params, body }) => {
      const item = body as { module?: unknown; values?: unknown };
      if (!validText(item?.module) || !validValues(item?.values))
        return error('Datos inválidos', 400);
      const [old] = await db.get<Item>(table(user!.userId), [params.id], {
        consistent: true,
      });
      if (!old || old.owner !== user!.userId || old.module !== item.module)
        return error('No encontrado', 404);
      const values = { ...item.values as Record<string, string> };
      if(item.module === 'Portfolio' && old.values.Aprobado === 'Sí'){
        const meaningful=['Título','Descripción','Imagen','Video','Video externo','Enlace','Tipo','Derechos de uso','MediaId','VideoId'];
        if(meaningful.some(key=>(old.values[key]||'')!==(values[key]||'')))values.Aprobado='No';
      }
      if(item.module==='Portfolio'&&!approvalReady(values))
        return error('Una muestra aprobada necesita título, descripción y foto o video',400);
      const all = await listAll(user!.userId);
      if (
        all.some(
          row =>
            row.id !== params.id &&
            row.module === item.module &&
            fingerprint(row.values) ===
              fingerprint(values)
        )
      )
        return error('Este registro ya existe', 409);
      const [ok] = await db.update(table(user!.userId), [
        {
          id: params.id,
          record: {
            owner: user!.userId,
            module: item.module,
            values,
            updatedAt: Date.now(),
          },
        },
      ]);
      return ok ? json({ updated: true }) : error('No se pudo guardar', 500);
    },
  ],
  'DELETE /api/records/:id': [
    requireAuth(),
    async ({ user, params }) => {
      const [old] = await db.get<Item>(table(user!.userId), [params.id], {
        consistent: true,
      });
      if (!old || old.owner !== user!.userId)
        return error('No encontrado', 404);
      const [ok] = await db.delete(table(user!.userId), [params.id]);
      return ok ? json({ deleted: true }) : error('No se pudo eliminar', 500);
    },
  ],
});
