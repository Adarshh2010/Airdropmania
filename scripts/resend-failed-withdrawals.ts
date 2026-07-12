import { config } from 'dotenv'
config({ path: '.env.local' })
import { createClient } from '@supabase/supabase-js'
import { sendWithdrawalCompletedEmail } from '../lib/email/transactional'

// Note: To run this script, you must provide the SUPABASE_SERVICE_ROLE_KEY
// e.g. SUPABASE_SERVICE_ROLE_KEY=your_key npx tsx scripts/resend-failed-withdrawals.ts

async function main() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!supabaseUrl || !serviceKey) {
    console.error('Error: NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set in environment variables.')
    process.exit(1)
  }

  const supabase = createClient(supabaseUrl, serviceKey)

  const { data: orders, error } = await supabase
    .from('orders')
    .select('id, profiles(email, full_name)')
    .eq('status', 'completed')
    .order('created_at', { ascending: false })
    .limit(15)

  if (error) {
    console.error('Error fetching orders:', error)
    process.exit(1)
  }

  if (!orders || orders.length === 0) {
    console.log('No completed orders found in the specified timeframe.')
    return
  }

  console.log(`Found ${orders.length} completed orders. Resending emails...`)

  const orderIds = orders.map(o => o.id)
  console.log("ORDER_IDS:", JSON.stringify(orderIds))
}

main().catch(console.error)
