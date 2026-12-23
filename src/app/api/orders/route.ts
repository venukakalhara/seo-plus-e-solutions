import { after, NextResponse } from 'next/server';
import { deliverAlerts } from '@/lib/notifications';
import { storageResponse } from '@/lib/storage-response';
import { createPublicOrder } from '@/lib/database';
import { publicInput } from '@/lib/public-request';
export const runtime = 'nodejs';
export async function POST(request: Request) {
  try { const result=await createPublicOrder(await publicInput(request));
    after(async()=>{await deliverAlerts(1,result.reference);});
    return NextResponse.json(result, { status: 201, headers: { 'Cache-Control': 'no-store' } }); }
  catch (error) { const unavailable=storageResponse(error);if(unavailable)return unavailable; return NextResponse.json({ error: error instanceof Error ? error.message : 'Unable to save order.' }, { status: 400 }); }
}
