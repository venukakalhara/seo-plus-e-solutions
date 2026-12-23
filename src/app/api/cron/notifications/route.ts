import { deliverAlerts } from '@/lib/notifications';

export const dynamic='force-dynamic';
export async function GET(request:Request){
  const secret=process.env.CRON_SECRET;
  if(!secret || request.headers.get('authorization')!=='Bearer '+secret)
    return Response.json({error:'Unauthorized'},{status:401});
  const result=await deliverAlerts();
  return Response.json(result,{status:result.configured?200:503,headers:{'Cache-Control':'no-store'}});
}
